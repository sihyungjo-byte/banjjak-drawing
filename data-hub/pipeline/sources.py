# -*- coding: utf-8 -*-
"""출처별 수집기. 모두 [(날짜키, 값)] 목록을 날짜 오름차순으로 돌려준다.
키가 필요한데 없으면 Skip을 던진다(실패가 아니라 '키 필요' 상태로 기록)."""
import csv
import io
import json
import os
import urllib.parse

from .common import MANUAL_DIR, START, Skip, http_get, http_json, key_from_date, today

_cache = {}


def _clean(pairs, freq):
    """중복 날짜는 뒤 값을 쓰고, 시작일 이전은 버리고, 정렬."""
    seen = {}
    lo = key_from_date(START, freq) if freq != "A" else "1980"
    for k, v in pairs:
        if v is None or k < lo:
            continue
        seen[k] = float(v)
    return sorted(seen.items())


# ── FRED ──────────────────────────────────────────────────────────────
def fred(code, freq):
    key = os.environ.get("FRED_API_KEY")
    if key:
        url = ("https://api.stlouisfed.org/fred/series/observations?file_type=json"
               f"&series_id={code}&observation_start={START}&api_key={key}")
        rows = http_json(url)["observations"]
        pairs = [(r["date"], r["value"]) for r in rows]
    else:  # 키 없이 받는 공개 CSV
        url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={code}&cosd={START}"
        text = http_get(url).decode("utf-8-sig")
        if text.lstrip().startswith("<"):
            raise ValueError("FRED가 CSV 대신 HTML을 돌려줌(시리즈 ID 확인)")
        rd = csv.reader(io.StringIO(text))
        head = next(rd)
        if len(head) < 2 or head[1].strip().upper() != code.upper():
            raise ValueError(f"FRED 응답 열 이름이 다름: {head}")
        pairs = [(r[0], r[1]) for r in rd if len(r) >= 2]
    out = []
    for d, v in pairs:
        v = v.strip()
        if v in ("", "."):
            continue
        out.append((key_from_date(d, freq), float(v)))
    return _clean(out, freq)


# ── 한국은행 ECOS ──────────────────────────────────────────────────────
def _ecos_period(freq, start):
    t = today()
    y, m = int(start[:4]), int(start[5:7])
    if freq == "D":
        return start.replace("-", ""), t.strftime("%Y%m%d")
    if freq == "M":
        return f"{y}{m:02d}", t.strftime("%Y%m")
    if freq == "Q":
        return f"{y}Q{(m - 1) // 3 + 1}", f"{t.year}Q{(t.month - 1) // 3 + 1}"
    return f"{y}", f"{t.year}"


def _ecos_key(time, cyc):
    if cyc == "D":
        return f"{time[:4]}-{time[4:6]}-{time[6:8]}"
    if cyc == "M":
        return f"{time[:4]}-{time[4:6]}"
    if cyc == "Q":
        return f"{time[:4]}-Q{time[-1]}"
    return time[:4]


ECOS_META = {}   # 코드 → {"name": 통계표·항목명, "unit": 단위}  (수집 후 검증·표기에 사용)


def ecos(code, freq):
    key = os.environ.get("ECOS_API_KEY")
    if not key:
        raise Skip("ECOS_API_KEY 없음")
    parts = code.split("/")
    if len(parts) < 3:
        raise ValueError("ECOS 코드는 통계표/주기/항목1[/항목2] 형식")
    stat, cyc, items = parts[0], parts[1], parts[2:]
    s, e = _ecos_period(cyc, START)
    path = "/".join(urllib.parse.quote(x, safe="*") for x in [stat, cyc, s, e] + items)
    out, begin, page = [], 1, 10000
    while True:
        url = f"https://ecos.bok.or.kr/api/StatisticSearch/{key}/json/kr/{begin}/{begin + page - 1}/{path}"
        j = http_json(url)
        if "StatisticSearch" not in j:
            res = j.get("RESULT", {})
            raise ValueError(f"ECOS {res.get('CODE')}: {res.get('MESSAGE')}")
        rows = j["StatisticSearch"]["row"]
        if rows and code not in ECOS_META:
            r0 = rows[0]
            ECOS_META[code] = {"name": " ".join(str(r0.get(k) or "") for k in ("STAT_NAME", "ITEM_NAME1", "ITEM_NAME2", "ITEM_NAME3")).strip(),
                               "unit": (r0.get("UNIT_NAME") or "").strip()}
        for r in rows:
            v = (r.get("DATA_VALUE") or "").replace(",", "").strip()
            if v not in ("", "-"):
                out.append((_ecos_key(r["TIME"], cyc), float(v)))
        total = int(j["StatisticSearch"]["list_total_count"])
        begin += page
        if begin > total:
            break
    return _clean(out, cyc)


def ecos_items(stat):
    """통계표의 항목코드 목록(코드 검증·보정용). python -m pipeline.collect --ecos-items 통계표코드"""
    key = os.environ.get("ECOS_API_KEY")
    if not key:
        raise Skip("ECOS_API_KEY 없음")
    j = http_json(f"https://ecos.bok.or.kr/api/StatisticItemList/{key}/json/kr/1/2000/{stat}")
    return j.get("StatisticItemList", {}).get("row", [])


# ── 세계은행 (연간): WDI, 그리고 '지표@27' 형식이면 세계경제전망(GEP, 전망치 포함) ──
WB_COUNTRIES = "KOR;USA;CHN;JPN;VNM;IDN;GTM;NIC;HTI;MMR;BGD;IND;MEX;WLD;WLT"


def wb(code, freq):
    cc, ind = code.split("/")
    ind, _, source = ind.partition("@")
    if ("wb", ind, source) not in _cache:
        url = (f"https://api.worldbank.org/v2/country/{WB_COUNTRIES}/indicator/{ind}"
               "?format=json&per_page=20000&date=1980:2100" + (f"&source={source}" if source else ""))
        j = http_json(url)
        if not isinstance(j, list) or len(j) < 2 or j[1] is None:
            raise ValueError(f"세계은행 응답 오류: {str(j)[:200]}")
        table = {}
        for r in j[1]:
            if r.get("value") is not None:
                table.setdefault(r["countryiso3code"] or r["country"]["id"], []).append((r["date"], r["value"]))
        _cache[("wb", ind, source)] = table
    pairs = _cache[("wb", ind, source)].get(cc)
    if not pairs:
        raise ValueError(f"세계은행 자료 없음: {code}")
    return _clean(pairs, "A")


# ── IMF 세계경제전망 (연간, 전망치 포함) ────────────────────────────────
def imf(code, freq):
    ind, cc = code.split("/")
    if ("imf", ind) not in _cache:
        j = http_json(f"https://www.imf.org/external/datamapper/api/v1/{ind}")
        _cache[("imf", ind)] = j.get("values", {}).get(ind, {})
    tab = _cache[("imf", ind)].get(cc)
    if not tab:
        raise ValueError(f"IMF 자료 없음: {code}")
    return _clean(list(tab.items()), "A")


# ── BIS ───────────────────────────────────────────────────────────────
def bis(code, freq):
    flow, key = code.split("/")
    url = (f"https://stats.bis.org/api/v2/data/dataflow/BIS/{flow}/1.0/{key}"
           f"?startPeriod={START[:7]}&format=csv")
    text = http_get(url, headers={"Accept": "text/csv"}).decode("utf-8-sig")
    rd = csv.DictReader(io.StringIO(text))
    out = []
    for r in rd:
        t, v = r.get("TIME_PERIOD"), (r.get("OBS_VALUE") or "").strip()
        if t and v and v.upper() != "NAN":
            out.append((key_from_date(t + "-01" if len(t) == 7 else t, freq), float(v)))
    if not out:
        raise ValueError(f"BIS 자료 없음: {code}")
    return _clean(out, freq)


# ── OECD: 주요 단기지표(KEI)와 경제전망(EO) ────────────────────────────
OECD_BASE = "https://sdmx.oecd.org/public/rest/data/"
KEI_DIMS = ("FREQ", "MEASURE", "UNIT_MEASURE", "ACTIVITY", "ADJUSTMENT", "TRANSFORMATION")


def _oecd_csv(path):
    text = http_get(OECD_BASE + path, headers={"Accept": "text/csv"}, timeout=120).decode("utf-8-sig")
    return csv.DictReader(io.StringIO(text))


def _period(t):
    return t if len(t) <= 7 else t[:7]      # 2026-11, 2026-Q3, 2026


def oecd(code, freq):
    """KEI/국가/주기.지표.단위.업종.계절조정.변환  또는  EO/국가/지표
    KEI는 국가당 한 번, EO는 지표당 한 번만 내려받아 나눠 쓴다(호출 수 절약)."""
    kind, cc, key = code.split("/")
    if kind == "KEI":
        if ("kei", cc) not in _cache:
            import time
            time.sleep(3)                    # OECD 호출 한도(분당 약 20회) 여유
            table = {}
            for r in _oecd_csv(f"OECD.SDD.STES,DSD_KEI@DF_KEI,/{cc}......?startPeriod={START[:7]}&format=csvfile"):
                if r.get("OBS_VALUE"):
                    table.setdefault(".".join(r[d] for d in KEI_DIMS), []).append((_period(r["TIME_PERIOD"]), float(r["OBS_VALUE"])))
            _cache[("kei", cc)] = table
        pairs = _cache[("kei", cc)].get(key)
    elif kind == "EO":
        if ("eo", key) not in _cache:
            table = {}
            for r in _oecd_csv(f"OECD.ECO.MAD,DSD_EO@DF_EO,/.{key}.A?startPeriod=1990&format=csvfile"):
                if r.get("OBS_VALUE"):
                    table.setdefault(r["REF_AREA"], []).append((r["TIME_PERIOD"][:4], float(r["OBS_VALUE"])))
            _cache[("eo", key)] = table
        pairs = _cache[("eo", key)].get(cc)
    else:
        raise ValueError(f"OECD 코드 형식 오류: {code}")
    if not pairs:
        raise ValueError(f"OECD 자료 없음: {code}")
    return _clean(pairs, freq)


# ── Yahoo Finance (비공식·보조) ────────────────────────────────────────
def yahoo(code, freq):
    import datetime as dt
    p1 = int(dt.datetime.fromisoformat(START).replace(tzinfo=dt.timezone.utc).timestamp())
    p2 = int(dt.datetime.now(dt.timezone.utc).timestamp())
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(code)}"
           f"?period1={p1}&period2={p2}&interval=1d&events=history")
    j = http_json(url, headers={"User-Agent": "Mozilla/5.0"})
    res = (j.get("chart", {}).get("result") or [None])[0]
    if not res or "timestamp" not in res:
        raise ValueError(f"Yahoo 자료 없음: {json.dumps(j.get('chart', {}).get('error'))}")
    off = res["meta"].get("gmtoffset", 0)
    closes = res["indicators"]["quote"][0]["close"]
    out = []
    for ts, c in zip(res["timestamp"], closes):
        if c is None or c <= 0:      # 비공식 소스: 0·음수 호가는 버린다
            continue
        d = dt.datetime.fromtimestamp(ts + off, dt.timezone.utc).date().isoformat()
        out.append((d, c))
    return _clean(out, "D")


# ── 수동 입력 ──────────────────────────────────────────────────────────
def manual(code, freq):
    p = os.path.join(MANUAL_DIR, code)
    if not os.path.exists(p):
        raise Skip("수동 입력 파일 없음")
    out = []
    with open(p, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            d, v = (r.get("date") or "").strip(), (r.get("value") or "").replace(",", "").replace("%", "").strip()
            if d and v:
                d = d.replace(".", "-").replace("/", "-")
                out.append((key_from_date(d, freq) if len(d) == 10 else d, float(v)))
    if not out:
        raise Skip("수동 입력 파일이 비어 있음")
    return _clean(out, freq)


CONNECTORS = {"fred": fred, "ecos": ecos, "wb": wb, "imf": imf, "bis": bis, "oecd": oecd,
              "yahoo": yahoo, "manual": manual}
# 2단계 커넥터(kosis, datago, dart, sec, kopis, kobis)는 아직 구현하지 않았다.
