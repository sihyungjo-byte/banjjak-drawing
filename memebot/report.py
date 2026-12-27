"""성적 집계와 실전 전환 심사."""
import random
from collections import Counter


def stats(trades, seed=7):
    n = len(trades)
    if not n:
        return {"n": 0}
    pnl = [t["proceeds"] - t["cost"] for t in trades]
    ret = [p / t["cost"] for p, t in zip(pnl, trades)]
    gains, losses = sum(p for p in pnl if p > 0), -sum(p for p in pnl if p < 0)
    rng = random.Random(seed)
    means = sorted(sum(rng.choices(ret, k=n)) / n for _ in range(2000))
    return {
        "n": n,
        "win": sum(p > 0 for p in pnl) / n,
        "pnl": sum(pnl),
        "avg": sum(ret) / n,
        "low": means[100],  # 부트스트랩 90% 구간
        "high": means[1899],
        "pf": gains / losses if losses else None,
        "ex_top3": sum(sorted(pnl)[:-3]),
        "days": (trades[-1]["closed"] - trades[0]["opened"]) / 86400,
    }


def gate(trades, live_cfg):
    """실전 전환을 막는 사유 목록. 비어 있으면 통과."""
    s, bad = stats(trades), []
    if s["n"] < live_cfg["gate_min_trades"]:
        bad.append(f"모의 거래 {s['n']:,}건 (기준 {live_cfg['gate_min_trades']:,}건)")
    if s.get("days", 0) < live_cfg["gate_min_days"]:
        bad.append(f"모의 기간 {s.get('days', 0):.1f}일 (기준 {live_cfg['gate_min_days']}일)")
    if s["n"]:
        if s["low"] <= 0:
            bad.append(f"거래당 평균 수익률의 90% 구간 하한이 0 이하 ({s['low']:+.2%})")
        if s["ex_top3"] <= 0:
            bad.append(f"상위 3건을 빼면 손실 ({s['ex_top3']:+.4f} SOL)")
    return bad


def text(store, cfg, sid):
    trades = store.trades(sid)
    s, pos = stats(trades), store.positions()
    out = [f"전략 {sid} / 현금 {store.get('cash') or 0:,.4f} SOL / 보유 {len(pos)}건"]
    for p in pos:
        out.append(f"  - {p['symbol']}: {p['value'] / p['cost'] - 1:+.1%}")
    if s["n"]:
        pf = "손실 없음" if s["pf"] is None else f"{s['pf']:.2f}"
        out += [
            f"완료 {s['n']:,}건, 승률 {s['win']:.1%}, 순손익 {s['pnl']:+,.4f} SOL (비용 포함), 기간 {s['days']:.1f}일",
            f"거래당 평균 {s['avg']:+.2%} (90% 구간 {s['low']:+.2%} ~ {s['high']:+.2%}), 손익비 {pf}",
            f"상위 3건 제외 손익 {s['ex_top3']:+,.4f} SOL",
            "매도 사유: " + ", ".join(f"{k} {v}" for k, v in Counter(t["reason"] for t in trades).most_common()),
        ]
    else:
        out.append("완료된 거래 없음")
    rows = store.db.execute(
        "SELECT result, COUNT(*) n FROM signals GROUP BY result ORDER BY n DESC LIMIT 12").fetchall()
    if rows:
        out.append("심사 결과: " + ", ".join(f"{r['result']} {r['n']:,}" for r in rows))
    bad = gate(trades, cfg["live"])
    out.append("실전 전환 심사: " + ("통과" if not bad else "미통과\n  - " + "\n  - ".join(bad)))
    return "\n".join(out)
