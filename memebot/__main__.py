import argparse
import json
import logging
import os
import sys
from pathlib import Path

from . import report
from .api import SOL, ApiError, Market, NoRoute
from .bot import Bot
from .broker import LiveBroker, PaperBroker, UnknownFill
from .store import Store, strategy_id

HERE = Path(__file__).parent
CONFIRM = "실제 돈을 잃을 수 있음을 확인"


def check(market):
    """각 API가 봇이 기대하는 형식으로 응답하는지 확인 (거래 없음)."""
    mints = market.discover()
    print(f"DEX Screener 발견: {len(mints)}개")
    pairs = market.pairs(mints[:30])
    print(f"DEX Screener 거래쌍: {len(pairs)}개")
    mint, pair = max(pairs.items(), key=lambda x: (x[1].get("liquidity") or {}).get("usd") or 0)
    print("  항목:", {k: pair.get(k) for k in ("txns", "volume", "priceChange", "liquidity", "pairCreatedAt")})
    q = market.quote(SOL, mint, 100_000_000)
    print("Jupiter 견적 outAmount:", q["outAmount"])
    rep = market.security(mint)
    print("RugCheck 항목:", sorted(rep))
    market_row = next((m for m in rep.get("markets") or [] if m.get("pubkey") == pair.get("pairAddress")), None)
    print("  거래쌍 일치:", bool(market_row), "/ 잠금:", ((market_row or {}).get("lp") or {}).get("lpLockedPct"))


def main():
    ap = argparse.ArgumentParser(prog="memebot")
    ap.add_argument("command", choices=["check", "run", "report"])
    ap.add_argument("--live", action="store_true", help="실제 자금으로 거래")
    ap.add_argument("--data", default=str(HERE), help="기록 저장 폴더")
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", stream=sys.stdout)

    cfg = json.loads((HERE / "config.json").read_text(encoding="utf-8"))
    data, sid = Path(a.data), strategy_id(cfg)
    data.mkdir(parents=True, exist_ok=True)
    if a.command == "check":
        try:
            return check(Market())
        except (ApiError, NoRoute, ValueError) as e:
            sys.exit(f"점검 실패: {e}")

    store = Store(data / ("live.db" if a.live else "paper.db"))
    if a.command == "report":
        return print(report.text(store, cfg, sid))

    market = Market()
    if a.live:
        bad = report.gate(Store(data / "paper.db").trades(sid), cfg["live"])
        if bad:
            sys.exit("실전 전환 심사 미통과:\n- " + "\n- ".join(bad))
        missing = [k for k in ("SOLANA_RPC_URL", "MEMEBOT_KEYPAIR") if not os.environ.get(k)]
        if missing:
            sys.exit("환경변수 필요: " + ", ".join(missing))
        if store.get("pending"):
            sys.exit(f"미확정 주문이 있습니다. 탐색기에서 확인하세요: {store.get('pending')}")
        if input(f"실전 모드입니다. 계속하려면 '{CONFIRM}' 입력: ").strip() != CONFIRM:
            sys.exit("취소")
        broker = LiveBroker(market, store, cfg)
    else:
        broker = PaperBroker(market, store, cfg)
    try:
        Bot(cfg, market, store, broker, stop_file=str(data / "STOP")).run()
    except KeyboardInterrupt:
        print("\n종료. 보유 포지션은 그대로 남아 있습니다.\n" + report.text(store, cfg, sid))
    except UnknownFill as e:
        sys.exit(f"체결 여부 불명으로 정지. 탐색기에서 서명 확인: {e}")


main()
