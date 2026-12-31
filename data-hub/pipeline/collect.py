# -*- coding: utf-8 -*-
"""월간 수집: 카탈로그의 자동 수집 지표를 받아 검증하고 data/series에 저장한다.

  python -m pipeline.collect                # 전체
  python -m pipeline.collect --only fred,bis # 커넥터 지정
  python -m pipeline.collect --ids KR_CPI,US_CPI
  python -m pipeline.collect --ecos-items 817Y002   # ECOS 항목코드 조회(코드 보정용)

원칙
- 수집에 실패하면 기존 자료를 지우지 않는다(상태만 '실패'로 기록).
- 과거 값이 바뀌면(통계 수정) data/revisions.csv에 남긴다.
- 검증에서 걸린 지표는 막지 않고 표시만 한다(사람이 실행 보고서에서 확인).
"""
import argparse
import ast
import csv
import datetime as dt
import json
import math
import os
import sys
import time

from . import sources
from .common import (DATA, Skip, load_catalog, month_add, read_series, to_monthly, today,
                     write_series)

STATUS = os.path.join(DATA, "status.json")
REVISIONS = os.path.join(DATA, "revisions.csv")
REPORT = os.path.join(DATA, "run_report.md")

# 주기별 '최신성' 기준: 마지막 관측일로부터 이 일수를 넘으면 '지연' 표시
STALE_DAYS = {"D": 14, "W": 28, "M": 100, "Q": 200, "A": 800}
Z_LIMIT = 5.0          # 최근 변화가 과거 변화 분포에서 이만큼 벗어나면 '급변'
XCHECK_TOL = 0.01      # 교차검증 허용오차(월평균 기준 상대차 1%). 고시 시점·휴일 차이로 0.5% 안팎은 정상
XCHECK_TOL_RATE = 0.15  # 금리(%)는 절대차 0.15%p
MIN_OBS = {"D": 60, "W": 12, "M": 12, "Q": 8, "A": 3}      # 이보다 적으면 코드 오류로 본다
PAUSE = {"fred": 0.25, "yahoo": 0.6, "ecos": 0.15, "bis": 0.3, "oecd": 0.0}


def key_to_date(k):
    """날짜키의 기간 말일(최신성 판단용)."""
    if "Q" in k:
        y, q = int(k[:4]), int(k[-1])
        return dt.date(y, q * 3, 28)
    if len(k) == 4:
        return dt.date(int(k), 12, 31)
    if len(k) == 7:
        return dt.date(int(k[:4]), int(k[5:7]), 28)
    return dt.date.fromisoformat(k)


def check_series(obs, freq, old, unit=""):
    """구조·최신성·급변·과거치 수정 점검. (flags, revisions) 반환."""
    flags, revs = [], []
    if any(not math.isfinite(v) for _, v in obs):
        flags.append("비정상값")
    age = (today() - key_to_date(obs[-1][0])).days
    if age > STALE_DAYS.get(freq, 100):
        flags.append(f"지연({age}일)")
    vals = [v for _, v in obs]
    if freq in ("D", "W"):
        cur = today().strftime("%Y-%m")   # 진행 중인 달은 평균이 불완전하므로 제외
        vals = [v for m, v in sorted(to_monthly(obs, freq, "avg").items()) if m < cur]
    if len(vals) >= 36:
        diffs = [b - a for a, b in zip(vals[:-1], vals[1:])]
        hist = diffs[:-1][-120:]
        mu = sum(hist) / len(hist)
        sd = (sum((d - mu) ** 2 for d in hist) / len(hist)) ** 0.5
        if sd > 0 and abs(diffs[-1] - mu) / sd > Z_LIMIT:
            flags.append(f"급변(z={abs(diffs[-1] - mu) / sd:.1f})")
    # 전년 대비 변화가 과거 분포에서 크게 벗어나면 표시(수준 지표만. 금리·비율은 제외)
    step = {"Q": 4}.get(freq, 12)
    if freq != "A" and unit not in ("%", "%p", "p") and len(vals) >= step * 6 and min(vals) > 0:
        yoy = [b / a - 1 for a, b in zip(vals[:-step], vals[step:])]
        hist = yoy[:-1][-120:]
        mu = sum(hist) / len(hist)
        sd = (sum((d - mu) ** 2 for d in hist) / len(hist)) ** 0.5
        if sd > 0 and abs(yoy[-1] - mu) / sd > 4:
            flags.append(f"전년비 이례({yoy[-1] * 100:+.0f}%)")
    # 일별 자료가 하루 사이 크게 오르내리기를 반복하면 표시(비공식 시세의 불량 호가 탐지)
    if freq == "D" and len(obs) >= 250:
        tail = [v for _, v in obs[-250:]]
        rets = [abs(b / a - 1) for a, b in zip(tail[:-1], tail[1:]) if a]
        lim = max(8 * sorted(rets)[len(rets) // 2], 0.02)
        jumps = sum(1 for r in rets[-60:] if r > lim)
        if jumps >= 5:
            flags.append(f"일별 값 튐(최근 60일 중 {jumps}회)")
    if old:
        o = dict(old)
        last_old = old[-1][0]
        for k, v in obs:
            if k == last_old and freq in ("D", "W"):
                continue      # 직전 실행의 마지막 값은 장중 값일 수 있어 수정으로 세지 않는다
            if k in o and o[k] != v:
                base = max(abs(o[k]), abs(v), 1e-12)
                if abs(o[k] - v) / base > 1e-6:
                    revs.append((k, o[k], v))
        missing = [k for k in o if k not in dict(obs)]
        if missing:
            flags.append(f"과거자료 {len(missing)}건 사라짐")
        if revs and len(revs) > 0.5 * len(o):
            flags.append("대량 수정(기준연도 개편 가능)")
    return flags, revs


# ── 파생 지표: 사칙연산만 허용 ──────────────────────────────────────────
def eval_expr(expr, env):
    def ev(n):
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Add, ast.Sub, ast.Mult, ast.Div)):
            a, b = ev(n.left), ev(n.right)
            if isinstance(n.op, ast.Add):
                return a + b
            if isinstance(n.op, ast.Sub):
                return a - b
            if isinstance(n.op, ast.Mult):
                return a * b
            return a / b
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.USub):
            return -ev(n.operand)
        if isinstance(n, ast.Name):
            return env[n.id]
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        raise ValueError("허용되지 않는 식")
    return ev(ast.parse(expr, mode="eval"))


def expr_names(expr):
    return sorted({n.id for n in ast.walk(ast.parse(expr, mode="eval")) if isinstance(n, ast.Name)})


def derive(expr, cat):
    """재료 지표를 월 값으로 맞춘 뒤 계산. 재료가 모두 있는 달만 값이 생긴다."""
    monthly = {}
    for name in expr_names(expr):
        row = cat.get(name)
        if row is None:
            raise ValueError(f"식에 없는 id: {name}")
        if row["주기"] not in ("D", "W", "M"):
            raise ValueError(f"파생식 재료는 일·주·월 자료만 가능: {name}")
        obs = read_series(name)
        if not obs:
            raise Skip(f"재료 없음: {name}")
        monthly[name] = to_monthly(obs, row["주기"], row["월집계"] or "avg")
    months = set.intersection(*(set(m) for m in monthly.values()))
    this_month = today().strftime("%Y-%m")
    out = []
    for m in sorted(months):
        if m >= this_month:   # 진행 중인 달은 제외
            continue
        try:
            out.append((m, eval_expr(expr, {k: v[m] for k, v in monthly.items()})))
        except ZeroDivisionError:
            pass
    if not out:
        raise Skip("겹치는 기간 없음")
    return out


def xcheck(row, cat, st):
    """교차검증: 같은 개념을 다른 출처에서 받은 값과 최근 12개월 월평균 비교."""
    other = cat.get(row["교차검증"])
    a, b = read_series(row["id"]), read_series(row["교차검증"]) if other else None
    if not a or not b or row["주기"] not in "DWM" or other["주기"] not in "DWM":
        return None
    ma, mb = to_monthly(a, row["주기"], "avg"), to_monthly(b, other["주기"], "avg")
    this_month = today().strftime("%Y-%m")
    common = [m for m in sorted(set(ma) & set(mb)) if m < this_month][-12:]
    if not common:
        return None
    is_rate = row["단위"] in ("%", "%p")
    worst = max((abs(ma[m] - mb[m]) if is_rate else abs(ma[m] - mb[m]) / max(abs(mb[m]), 1e-12), m) for m in common)
    tol = XCHECK_TOL_RATE if is_rate else XCHECK_TOL
    return {"with": row["교차검증"], "worst": round(worst[0], 5), "month": worst[1],
            "unit": "%p" if is_rate else "비율", "ok": worst[0] <= tol}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="커넥터 지정(쉼표)")
    ap.add_argument("--ids", help="지표 id 지정(쉼표)")
    ap.add_argument("--ecos-items", help="ECOS 통계표의 항목코드 목록을 출력")
    a = ap.parse_args()

    if a.ecos_items:
        for r in sources.ecos_items(a.ecos_items):
            print(r.get("ITEM_CODE"), r.get("ITEM_NAME"), r.get("CYCLE"), r.get("START_TIME"), r.get("END_TIME"), sep="\t")
        return

    rows = load_catalog()
    cat = {r["id"]: r for r in rows}
    only = set(a.only.split(",")) if a.only else None
    ids = set(a.ids.split(",")) if a.ids else None
    status = json.load(open(STATUS, encoding="utf-8")) if os.path.exists(STATUS) else {}
    status = {k: v for k, v in status.items() if k in cat}      # 목록에서 빠진 지표의 상태는 지운다
    run_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    all_revs = []

    def record(row, **kw):
        prev = status.get(row["id"], {})
        keep = {k: prev[k] for k in ("n", "first", "last", "last_value", "ok_at") if k in prev}
        status[row["id"]] = {**keep, **kw, "run_at": run_at}

    todo = [r for r in rows if (not only or r["커넥터"] in only) and (not ids or r["id"] in ids)]
    up, down = {}, {}      # 출처별 성공·실패 횟수(출처 전체가 막혔을 때 빨리 넘어가기 위함)
    todo.sort(key=lambda r: r["커넥터"] == "derived")   # 파생은 재료를 받은 뒤 마지막에
    for i, row in enumerate(todo, 1):
        sid, conn, freq = row["id"], row["커넥터"], row["주기"]
        try:
            if conn == "derived":
                obs = derive(row["코드"], cat)
            elif conn in sources.CONNECTORS:
                if not row["코드"]:
                    raise Skip("코드 미정")
                if down.get(conn, 0) >= 3 and not up.get(conn):
                    raise ConnectionError("출처 접속 불가: 같은 출처가 연속 3회 실패해 이번 실행에서는 건너뜀")
                obs = sources.CONNECTORS[conn](row["코드"], freq)
                time.sleep(PAUSE.get(conn, 0))
            else:
                raise Skip("2단계 커넥터(미구현)")
            if not obs:
                raise ValueError("관측치 0건")
            if conn not in ("manual", "derived") and len(obs) < MIN_OBS[freq]:
                raise ValueError(f"관측치가 너무 적음({len(obs)}건): 코드가 맞는지 확인")
            extra = {}
            if conn == "ecos":
                meta = sources.ECOS_META.get(row["코드"], {})
                want = row.get("검증어", "")
                if want and want not in meta.get("name", ""):
                    raise ValueError(f"항목명 불일치: '{want}'이(가) 응답 항목명 '{meta.get('name')}'에 없음 → 코드 확인")
                extra = {"api_name": meta.get("name", ""), "api_unit": meta.get("unit", "")}
            old = read_series(sid)
            flags, revs = check_series(obs, freq, old, row["단위"])
            if old and old[0][0] < obs[0][0]:
                # 누적 보관: 출처가 제공 기간을 줄여도 이미 받은 과거 값은 지우지 않는다
                kept = [(k, v) for k, v in old if k < obs[0][0]]
                obs = kept + obs
                flags = [f for f in flags if "사라짐" not in f]
                extra["kept"] = len(kept)
            write_series(sid, obs)
            all_revs += [(run_at, sid, k, o, n) for k, o, n in revs[:50]]
            record(row, status="ok", msg="", n=len(obs), first=obs[0][0], last=obs[-1][0],
                   last_value=obs[-1][1], flags=flags, revised=len(revs), ok_at=run_at, **extra)
            print(f"[{i}/{len(todo)}] ok   {sid} {obs[-1][0]} {obs[-1][1]:g} {' '.join(flags)}", flush=True)
            up[conn] = up.get(conn, 0) + 1
        except Skip as e:
            kind = "manual" if conn == "manual" else "key" if "KEY" in str(e) else "wait" if conn == "derived" else "skip"
            record(row, status=kind, msg=str(e), flags=[])
        except Exception as e:  # noqa: BLE001  수집 실패는 기록하고 계속
            record(row, status="fail", msg=f"{type(e).__name__}: {e}"[:300], flags=[])
            down[conn] = down.get(conn, 0) + 1
            print(f"[{i}/{len(todo)}] FAIL {sid} {type(e).__name__}: {e}"[:200], flush=True)

    # 한 출처가 이번 실행에서 한 건도 성공하지 못했으면 지표 문제가 아니라 접속 문제로 본다
    for row in todo:
        c = row["커넥터"]
        if status[row["id"]]["status"] == "fail" and down.get(c) and not up.get(c):
            status[row["id"]]["status"] = "blocked"
    for row in rows:
        if row["교차검증"] and status.get(row["id"], {}).get("status") == "ok":
            try:
                status[row["id"]]["xcheck"] = xcheck(row, cat, status)
            except Exception as e:  # noqa: BLE001
                status[row["id"]]["xcheck"] = {"error": str(e)}

    os.makedirs(DATA, exist_ok=True)
    json.dump(status, open(STATUS, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    if all_revs:
        new = not os.path.exists(REVISIONS)
        with open(REVISIONS, "a", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            if new:
                w.writerow(["run_at", "id", "date", "old", "new"])
            w.writerows(all_revs)
    write_report(rows, status, run_at, all_revs)
    fails = [r["id"] for r in todo if status[r["id"]]["status"] in ("fail", "blocked")]
    print(f"\n완료: 성공 {sum(status[r['id']]['status'] == 'ok' for r in todo)} / 실패 {len(fails)} / 대상 {len(todo)}")
    # 실패가 대상의 20%를 넘으면 실행 자체를 실패로 본다(월간 작업에서 알림이 가도록)
    sys.exit(1 if len(fails) > 0.2 * max(len(todo), 1) else 0)


def write_report(rows, status, run_at, revs):
    cnt = {}
    for r in rows:
        s = status.get(r["id"], {}).get("status", "미실행")
        cnt[s] = cnt.get(s, 0) + 1
    label = {"ok": "수집 성공", "fail": "수집 실패", "blocked": "출처 접속 불가", "key": "키 필요", "manual": "수동 입력 대기", "wait": "재료 지표 대기(계산 지표)", "skip": "2단계·코드 미정"}
    L = [f"# 월간 수집 실행 보고서", "", f"- 실행 시각(UTC): {run_at}", f"- 전체 지표: {len(rows):,}개"]
    L += [f"- {label.get(k, k)}: {v:,}개" for k, v in sorted(cnt.items())]
    sect = [("수집 실패 (원인 확인 후 코드 보정)", lambda s: s.get("status") == "fail", lambda s: s.get("msg", "")),
            ("출처 접속 불가 (실행 환경의 네트워크·차단 확인, 지표 코드 문제 아님)", lambda s: s.get("status") == "blocked", lambda s: s.get("msg", "")),
            ("검증 표시 (값은 반영됨, 확인 필요)", lambda s: s.get("status") == "ok" and s.get("flags"), lambda s: ", ".join(s["flags"])),
            ("교차검증 불일치", lambda s: s.get("xcheck") and s["xcheck"].get("ok") is False,
             lambda s: f"{s['xcheck']['with']}와 최대 차이 {s['xcheck']['worst']} ({s['xcheck']['unit']}, {s['xcheck']['month']})")]
    for title, cond, text in sect:
        hit = [(r, status[r["id"]]) for r in rows if r["id"] in status and cond(status[r["id"]])]
        L += ["", f"## {title}: {len(hit)}건", ""]
        L += [f"- `{r['id']}` {r['지표명']} — {text(s)}" for r, s in hit] or ["- 없음"]
    by = {}
    for _, sid, *_ in revs:
        by[sid] = by.get(sid, 0) + 1
    L += ["", f"## 과거치 수정: {len(by)}개 지표", ""]
    L += [f"- `{k}` {v}건" + (" 이상" if v >= 50 else "") for k, v in sorted(by.items(), key=lambda x: -x[1])[:40]] or ["- 없음"]
    open(REPORT, "w", encoding="utf-8").write("\n".join(L) + "\n")


if __name__ == "__main__":
    main()
