"""매수 후보 심사와 매도 판단. 네트워크 접근이 없는 순수 함수만 둔다."""


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def clamp(x):
    return max(0.0, min(1.0, x))


def evaluate(pair, now, c):
    """(점수, 탈락 사유). 자료가 빠져 있으면 탈락시킨다."""
    liq = num((pair.get("liquidity") or {}).get("usd"))
    vol = pair.get("volume") or {}
    chg = pair.get("priceChange") or {}
    tx = (pair.get("txns") or {}).get("m5") or {}
    if liq is None:
        return 0, "유동성 자료 없음(상장 전 추정)"
    v1, v5 = num(vol.get("h1")), num(vol.get("m5"))
    c5, c1 = num(chg.get("m5")), num(chg.get("h1"))
    buys, sells, created = num(tx.get("buys")), num(tx.get("sells")), num(pair.get("pairCreatedAt"))
    if None in (v1, v5, c5, c1, buys, sells, created):
        return 0, "자료 누락"
    age_min = (now - created / 1000) / 60
    if liq < c["min_liquidity_usd"]:
        return 0, "유동성 부족"
    if v1 < c["min_volume_h1_usd"]:
        return 0, "거래량 부족"
    if age_min < c["min_age_minutes"]:
        return 0, "너무 신규"
    if age_min > c["max_age_hours"] * 60:
        return 0, "너무 오래됨"
    if buys + sells < c["min_txns_m5"]:
        return 0, "체결 수 부족"
    ratio = buys / (buys + sells)
    if ratio < c["min_buy_ratio_m5"]:
        return 0, "매수세 약함"
    if not c["min_change_m5_pct"] <= c5 <= c["max_change_m5_pct"]:
        return 0, "5분 등락률 범위 밖"
    if c1 <= 0:
        return 0, "1시간 추세 하락"
    accel = v5 * 12 / v1
    score = 100 * (
        0.30 * clamp((ratio - 0.5) / 0.25)
        + 0.30 * clamp((accel - 0.5) / 1.5)
        + 0.20 * clamp(c1 / 50)
        + 0.20 * clamp(liq / 150000)
    )
    return score, None if score >= c["min_score"] else "점수 미달"


def security_problem(rep, pair_address, c):
    """위험 사유 또는 None. 확인할 수 없는 항목도 위험으로 본다."""
    if not isinstance(rep, dict):
        return "보안자료 없음"
    if rep.get("rugged") is not False:
        return "러그 표시 또는 미확인"
    token = rep.get("token") or {}
    for key, label in (("mintAuthority", "추가발행 권한"), ("freezeAuthority", "동결 권한")):
        if key not in rep and key not in token:
            return f"{label} 미확인"
        if rep.get(key) or token.get(key):
            return f"{label} 살아있음"
    score = num(rep.get("score_normalised"))
    if score is None or score > c["max_rug_score"]:
        return "위험점수 높음 또는 미확인"
    if any((r or {}).get("level") == "danger" for r in rep.get("risks") or []):
        return "danger 등급 위험"
    market = next((m for m in rep.get("markets") or [] if m.get("pubkey") == pair_address), None)
    locked = num(((market or {}).get("lp") or {}).get("lpLockedPct"))
    if locked is None or locked < c["min_lp_locked_pct"]:
        return "유동성 미잠금 또는 미확인"
    holders = rep.get("topHolders")
    if not holders:
        return "보유자 자료 없음"
    known = rep.get("knownAccounts") or {}
    amm = {a for a, v in known.items() if (v or {}).get("type") == "AMM"}
    pcts = []
    for h in holders:
        if h.get("address") in amm or h.get("owner") in amm:
            continue
        p = num(h.get("pct"))
        if p is None:
            return "보유자 비중 미확인"
        pcts.append(p)
    pcts.sort(reverse=True)
    if pcts and (pcts[0] > c["max_holder_pct"] or sum(pcts[:10]) > c["max_top10_pct"]):
        return "보유 집중"
    return None


def exit_reason(pos, value, liquidity, now, c):
    """value는 지금 전량 매도할 때 받을 SOL 견적, pos['peak']는 그 최고치."""
    gain = (value / pos["cost"] - 1) * 100
    peak_gain = (pos["peak"] / pos["cost"] - 1) * 100
    held_min = (now - pos["opened"]) / 60
    if gain <= -c["stop_loss_pct"]:
        return "손절"
    if liquidity is not None and liquidity < pos["entry_liq"] * (1 - c["liquidity_drop_exit_pct"] / 100):
        return "유동성 이탈"
    if peak_gain >= c["trail_start_pct"] and value <= pos["peak"] * (1 - c["trail_drop_pct"] / 100):
        return "트레일링 스톱"
    if held_min >= c["stale_minutes"] and gain < c["stale_min_gain_pct"]:
        return "횡보 청산"
    if held_min >= c["max_hold_hours"] * 60:
        return "보유시간 초과"
    return None
