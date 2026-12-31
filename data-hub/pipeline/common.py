# -*- coding: utf-8 -*-
"""공통 도구: 카탈로그 읽기, 날짜 키, 월 집계, HTTP."""
import csv
import datetime as dt
import json
import os
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG = os.path.join(ROOT, "catalog", "indicators.csv")
DATA = os.environ.get("HUB_DATA") or os.path.join(ROOT, "data")   # HUB_DATA: 시험용 자료 폴더
SERIES_DIR = os.path.join(DATA, "series")
MANUAL_DIR = os.path.join(DATA, "manual")

START = os.environ.get("HUB_START", "2000-01-01")   # 수집 시작일
UA = "group-data-hub/1.0 (monthly macro collector)"


class Skip(Exception):
    """수집 대상이 아니거나 키가 없어 건너뜀(실패 아님)."""


def load_catalog():
    with open(CATALOG, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    ids = [r["id"] for r in rows]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        raise SystemExit(f"카탈로그 id 중복: {sorted(dup)}")
    nos = [r["no"] for r in rows]
    if len(set(nos)) != len(nos):
        raise SystemExit("카탈로그 no 중복: no는 한 번 부여하면 바꾸지 않는 고유 번호")
    return rows


def http_get(url, headers=None, timeout=60, retries=3):
    """GET. 일시 오류(5xx, 429, 연결 오류)는 간격을 늘려 다시 시도."""
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            last = e
            if e.code not in (429, 500, 502, 503, 504):
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last = e
        time.sleep(2 * (i + 1) ** 2)
    raise last


def http_json(url, **kw):
    return json.loads(http_get(url, **kw).decode("utf-8-sig"))


# ── 날짜 키: D/W 'YYYY-MM-DD', M 'YYYY-MM', Q 'YYYY-Qn', A 'YYYY' ──
def key_from_date(d, freq):
    """ISO 날짜 문자열을 주기에 맞는 키로."""
    y, m = int(d[:4]), int(d[5:7])
    if freq == "M":
        return f"{y:04d}-{m:02d}"
    if freq == "Q":
        return f"{y:04d}-Q{(m - 1) // 3 + 1}"
    if freq == "A":
        return f"{y:04d}"
    return d[:10]


def month_of(key):
    return key[:7]


def month_add(ym, n):
    y, m = int(ym[:4]), int(ym[5:7])
    k = y * 12 + (m - 1) + n
    return f"{k // 12:04d}-{k % 12 + 1:02d}"


def month_range(a, b):
    out = []
    while a <= b:
        out.append(a)
        a = month_add(a, 1)
    return out


def to_monthly(obs, freq, how="avg"):
    """일·주 관측치를 월 값으로. how: avg(평균) / eop(월말) / sum(합계).
    월 자료는 그대로 dict로 돌려준다. 분기·연 자료는 지원하지 않는다."""
    if freq == "M":
        return dict(obs)
    if freq not in ("D", "W"):
        raise ValueError("월 변환은 일·주·월 자료만 가능")
    buckets = {}
    for d, v in obs:
        buckets.setdefault(d[:7], []).append(v)
    if how == "eop":
        return {m: vs[-1] for m, vs in buckets.items()}
    if how == "sum":
        return {m: sum(vs) for m, vs in buckets.items()}
    return {m: sum(vs) / len(vs) for m, vs in buckets.items()}


def read_series(sid):
    p = os.path.join(SERIES_DIR, sid + ".csv")
    if not os.path.exists(p):
        return None
    out = []
    with open(p, encoding="utf-8", newline="") as f:
        rd = csv.reader(f)
        next(rd, None)
        for row in rd:
            if len(row) >= 2 and row[1] != "":
                out.append((row[0], float(row[1])))
    return out


def write_series(sid, obs):
    os.makedirs(SERIES_DIR, exist_ok=True)
    p = os.path.join(SERIES_DIR, sid + ".csv")
    with open(p, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["date", "value"])
        for d, v in obs:
            w.writerow([d, repr(round(v, 10)) if v != int(v) else str(int(v))])


def today():
    """실행 기준일. HUB_TODAY로 고정할 수 있다(재현·테스트용)."""
    t = os.environ.get("HUB_TODAY")
    return dt.date.fromisoformat(t) if t else dt.datetime.now(dt.timezone.utc).date()
