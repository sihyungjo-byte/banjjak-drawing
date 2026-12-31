# -*- coding: utf-8 -*-
"""조회 화면용 자료 묶음과 배포 파일을 만든다.

  python -m pipeline.build

만드는 것
- dist/data.json            화면이 읽는 자료(월·분기·연 단위로 정리)
- dist/index.html, app.js, app.css   웹 게시용(차트 라이브러리는 CDN에서 받음)
- dist/data-hub-offline.html         파일 하나로 열리는 사본(메신저·공유폴더 배포용, 인터넷 불필요)

일·주 자료는 월평균과 월말 값을 함께 싣는다. 진행 중인 달은 평균이 왜곡되므로 싣지 않는다.
"""
import json
import os
import shutil

from .common import DATA, ROOT, load_catalog, month_range, read_series, to_monthly, today

DASH = os.path.join(ROOT, "dashboard")
DIST = os.path.join(ROOT, "dist")
STATUS = os.path.join(DATA, "status.json")


def r6(v):
    return None if v is None else float(f"{v:.6g}")


def q_range(a, b):
    out, (y, q) = [], (int(a[:4]), int(a[-1]))
    while f"{y}-Q{q}" <= b:
        out.append(f"{y}-Q{q}")
        q += 1
        if q == 5:
            y, q = y + 1, 1
    return out


def pack(row, obs, this_month):
    f = row["주기"]
    if f in ("D", "W"):
        avg, eop = to_monthly(obs, f, "avg"), to_monthly(obs, f, "eop")
        months = [m for m in sorted(avg) if m < this_month]
        if not months:
            return None
        grid = month_range(months[0], months[-1])
        out = {"f": "M", "s": grid[0], "v": [r6(avg.get(m)) for m in grid], "e": [r6(eop.get(m)) for m in grid],
               "d": "e" if row["월집계"] == "eop" else "v", "ld": [obs[-1][0], r6(obs[-1][1])]}
        if this_month in avg:      # 진행 중인 달: 지금까지의 평균(월중 값). 화면에서 따로 표시한다
            out["pm"] = [this_month, r6(avg[this_month])]
        if row["월집계"] == "sum":
            out.pop("pm", None)
            s = to_monthly(obs, f, "sum")
            out["v"], out["d"] = [r6(s.get(m)) for m in grid], "v"
            del out["e"]
        return out
    d = dict(obs)
    if f == "M":
        grid = month_range(obs[0][0], obs[-1][0])
        return {"f": "M", "s": grid[0], "v": [r6(d.get(m)) for m in grid]}
    if f == "Q":
        grid = q_range(obs[0][0], obs[-1][0])
        return {"f": "Q", "s": grid[0], "v": [r6(d.get(q)) for q in grid]}
    y0, y1 = int(obs[0][0]), int(obs[-1][0])
    out = {"f": "A", "s": str(y0), "v": [r6(d.get(str(y))) for y in range(y0, y1 + 1)]}
    if row["커넥터"] == "imf" or row["id"].startswith(("EO_", "GEP_")):
        out["fc"] = today().year      # 이 해부터는 추정·전망치
    return out


def main():
    rows = load_catalog()
    status = json.load(open(STATUS, encoding="utf-8")) if os.path.exists(STATUS) else {}
    this_month = today().strftime("%Y-%m")
    cats = sorted({r["대분류"] for r in rows})
    ind, series = [], {}
    for r in rows:
        st = status.get(r["id"], {})
        obs = read_series(r["id"])
        packed = pack(r, obs, this_month) if obs else None
        if packed:
            series[r["id"]] = packed
        code = st.get("status") or ("manual" if r["커넥터"] == "manual" else "skip")
        if packed is None and code == "ok":
            code = "skip"
        ind.append({
            "no": int(r["no"]), "id": r["id"], "c": cats.index(r["대분류"]), "sub": r["중분류"], "name": r["지표명"],
            "unit": (st.get("api_unit") if r["단위"] == "지수" and st.get("api_unit") else r["단위"]), "f": r["주기"], "src": r["출처"], "g": r["등급"], "p": int(r["단계"] or 1),
            "seg": r["부문"].split(";"), "core": r["핵심"], "note": r["비고"], "view": r.get("기본보기", ""),
            "pref": r.get("우선지표", ""), "lic": r.get("라이선스", ""), "kind": r.get("소스구분", ""),
            "st": code, "has": 1 if packed else 0, "flags": st.get("flags", []),
            "x": st.get("xcheck"), "msg": st.get("msg", "") if code == "fail" else "",
            "code": r["코드"], "conn": r["커넥터"], "own": r.get("담당", ""),
        })
    n_ok = sum(i["has"] for i in ind)
    bundle = {"meta": {"built": today().isoformat(), "this_month": this_month, "total": len(ind), "with_data": n_ok},
              "cats": cats, "ind": ind, "s": series}

    os.makedirs(DIST, exist_ok=True)
    blob = json.dumps(bundle, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(DIST, "data.json"), "w", encoding="utf-8").write(blob)
    for name in ("index.html", "app.js", "app.css"):
        shutil.copy(os.path.join(DASH, name), os.path.join(DIST, name))

    # 파일 하나짜리 사본: 스타일·라이브러리·자료·코드를 모두 넣는다
    html = open(os.path.join(DASH, "index.html"), encoding="utf-8").read()
    css = open(os.path.join(DASH, "app.css"), encoding="utf-8").read()
    js = open(os.path.join(DASH, "app.js"), encoding="utf-8").read()
    lib = open(os.path.join(DASH, "vendor", "echarts.min.js"), encoding="utf-8").read()
    safe = lambda s: s.replace("</script", "<\\/script")
    parts = html.split("<!--HUB:")
    out = [parts[0]]
    for p in parts[1:]:
        tag, rest = p.split("-->", 1)
        body, tail = rest.split("<!--/HUB-->", 1)
        if tag == "CSS":
            out.append(f"<style>\n{css}\n</style>")
        elif tag == "LIB":
            out.append(f"<script>{safe(lib)}</script>")
        elif tag == "APP":
            out.append(f"<script>window.__HUB_DATA__={safe(blob)};</script>\n<script>\n{safe(js)}\n</script>")
        else:
            out.append(body)
        out.append(tail)
    open(os.path.join(DIST, "data-hub-offline.html"), "w", encoding="utf-8").write("".join(out))
    print(f"지표 {len(ind):,}개 중 자료 있음 {n_ok:,}개 · data.json {len(blob) / 1e6:.2f}MB")


if __name__ == "__main__":
    main()
