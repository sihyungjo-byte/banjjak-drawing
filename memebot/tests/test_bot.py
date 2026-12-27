import copy
import json
import tempfile
import unittest
from pathlib import Path

from memebot import report, strategy
from memebot.api import SOL, ApiError, NoRoute
from memebot.bot import Bot
from memebot.broker import LiveBroker, NotFilled, PaperBroker, UnknownFill
from memebot.store import Store

CFG = json.loads((Path(__file__).parent.parent / "config.json").read_text(encoding="utf-8"))
C, T0 = CFG["strategy"], 1_800_000_000
PAIR = {"pairAddress": "P", "baseToken": {"address": "M", "symbol": "TST"}, "liquidity": {"usd": 150000},
        "volume": {"h1": 100000, "m5": 16000}, "priceChange": {"m5": 8, "h1": 40},
        "txns": {"m5": {"buys": 70, "sells": 30}}, "pairCreatedAt": (T0 - 7200) * 1000}
SAFE = {"rugged": False, "mintAuthority": None, "freezeAuthority": None, "score_normalised": 5, "risks": [],
        "markets": [{"pubkey": "P", "lp": {"lpLockedPct": 100}}],
        "knownAccounts": {"POOL": {"type": "AMM"}},
        "topHolders": [{"address": "x", "owner": "POOL", "pct": 60}, {"address": "y", "owner": "y", "pct": 3}]}


class FakeMarket:
    def __init__(self):
        self.price, self.error = 1e-6, None  # 토큰 1단위당 SOL lamport 환산 전 가격
        self.pair, self.rep = copy.deepcopy(PAIR), copy.deepcopy(SAFE)

    def discover(self):
        return ["M"]

    def pairs(self, mints):
        return {"M": self.pair} if "M" in mints else {}

    def security(self, mint):
        return self.rep

    def quote(self, src, dst, amount, slippage_bps=300):
        if self.error:
            raise self.error
        out = amount / self.price if src == SOL else amount * self.price
        return {"outAmount": str(int(out * 0.99))}


class BotTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.now = T0
        self.m = FakeMarket()
        self.s = Store(Path(self.tmp.name) / "t.db")
        self.addCleanup(self.s.db.close)
        self.bot = self.make()

    def make(self):
        b = PaperBroker(self.m, self.s, CFG, sleep=lambda _: None)
        return Bot(CFG, self.m, self.s, b, lambda: self.now, str(Path(self.tmp.name) / "STOP"))

    def reason(self):
        return self.s.trades()[-1]["reason"]

    def test_buy_and_costs(self):
        self.bot.step(True)
        p = self.s.positions()[0]
        self.assertAlmostEqual(p["cost"], 0.1 + 0.0005 + 0.00204)
        self.assertAlmostEqual(self.s.get("cash"), 1 - p["cost"])

    def test_stop_loss_and_cooldown(self):
        self.bot.step(True)
        self.m.price *= 0.8
        self.bot.step(True)
        self.assertEqual(self.reason(), "손절")
        self.assertLess(self.s.get("cash"), 1)
        self.assertEqual(self.s.positions(), [])  # 냉각시간 때문에 즉시 재매수하지 않음

    def test_trailing_survives_restart(self):
        self.bot.step(True)
        self.m.price *= 2
        self.bot.step(False)
        self.assertEqual(len(self.s.positions()), 1)
        self.bot = self.make()
        self.m.price *= 0.8
        self.bot.step(False)
        self.assertEqual(self.reason(), "트레일링 스톱")
        self.assertGreater(self.s.get("cash"), 1)

    def test_no_route_is_total_loss_but_outage_is_not(self):
        self.bot.step(True)
        self.m.error = ApiError("down")
        for _ in range(5):
            self.now += 600
            self.bot.step(False)
        self.assertEqual(len(self.s.positions()), 1)
        self.m.error = NoRoute("x")
        self.bot.step(False)
        self.now += 601
        self.bot.step(False)
        t = self.s.trades()[-1]
        self.assertEqual((t["proceeds"], t["reason"]), (0, "매도 불가(전액 손실)"))

    def test_liquidity_pull(self):
        self.bot.step(True)
        self.m.pair["liquidity"]["usd"] = 50000
        self.bot.step(False)
        self.assertEqual(self.reason(), "유동성 이탈")

    def test_limits(self):
        self.bot.entry_block()
        self.s.set("cash", 0.89)
        self.assertEqual(self.bot.entry_block(), "일일 손실 한도")
        self.s.set("cash", 0.69)
        self.assertEqual(self.bot.entry_block(), "최대 낙폭 도달")
        self.s.set("cash", 1)
        self.assertIn("정지됨", self.bot.entry_block())

    def test_stop_file(self):
        Path(self.bot.stop_file).touch()
        self.bot.step(True)
        self.assertEqual(self.s.positions(), [])

    def test_missing_market_data_rejected(self):
        for k in ("liquidity", "volume", "priceChange", "txns", "pairCreatedAt"):
            p = {**PAIR, k: None}
            self.assertIn("자료", strategy.evaluate(p, T0, C)[1], k)

    def test_security_fails_closed(self):
        self.assertIsNone(strategy.security_problem(SAFE, "P", C))
        for k in ("rugged", "mintAuthority", "freezeAuthority", "score_normalised", "markets", "topHolders"):
            r = {a: b for a, b in SAFE.items() if a != k}
            self.assertIsNotNone(strategy.security_problem(r, "P", C), k)
        self.assertIsNotNone(strategy.security_problem({**SAFE, "mintAuthority": "A"}, "P", C))
        self.assertIsNotNone(strategy.security_problem(
            {**SAFE, "markets": [{"pubkey": "P", "lp": {"lpLockedPct": 10}}]}, "P", C))
        self.assertIsNotNone(strategy.security_problem(
            {**SAFE, "topHolders": [{"address": "w", "owner": "w", "pct": 25}]}, "P", C))

    def test_gate(self):
        def trades(rets):
            return [{"cost": 1, "proceeds": 1 + r, "opened": T0 + i * 86400 / 5, "closed": T0 + i * 86400 / 5 + 60,
                     "reason": "x"} for i, r in enumerate(rets)]
        self.assertTrue(report.gate([], CFG["live"]))
        self.assertEqual(report.gate(trades([0.2, -0.1] * 60), CFG["live"]), [])
        self.assertTrue(report.gate(trades([-0.05] * 119 + [50]), CFG["live"]))  # 대박 1건 의존
        self.assertTrue(report.gate(trades([0.2, -0.1] * 10), CFG["live"]))
        report.text(self.s, CFG, self.bot.sid)


class LiveTest(unittest.TestCase):
    """가짜 RPC로 서명·체결확인 경로만 검사한다. 실제 체인 검증은 아니다."""

    def setUp(self):
        import base64
        try:
            from solders.hash import Hash
            from solders.keypair import Keypair
            from solders.message import MessageV0
            from solders.signature import Signature
            from solders.system_program import TransferParams, transfer
            from solders.transaction import VersionedTransaction
        except ImportError:
            self.skipTest("solders 미설치")
        kp = Keypair()
        ix = transfer(TransferParams(from_pubkey=kp.pubkey(), to_pubkey=Keypair().pubkey(), lamports=1))
        msg = MessageV0.try_compile(kp.pubkey(), [ix], [], Hash.default())
        raw = base64.b64encode(bytes(VersionedTransaction.populate(msg, [Signature.default()]))).decode()
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.s = Store(Path(self.tmp.name) / "l.db")
        self.addCleanup(self.s.db.close)
        self.status, self.height, self.sent = None, 0, []
        m = FakeMarket()
        m.swap_tx = lambda *a: (raw, 100)
        b = self.b = LiveBroker.__new__(LiveBroker)
        b.m, b.s, b.c, b.sleep, b.kp, b.owner = m, self.s, CFG["live"], lambda _: None, kp, str(kp.pubkey())
        bal = lambda a: [{"mint": "M", "owner": b.owner, "uiTokenAmount": {"amount": str(a)}}]
        meta = {"preBalances": [10**9], "postBalances": [9 * 10**8 - 5000],
                "preTokenBalances": [], "postTokenBalances": bal(777)}

        def rpc(method, *p):
            if method == "sendTransaction":
                self.assertTrue(self.s.get("pending"))  # 전송 전에 기록됐는지
                VersionedTransaction.from_bytes(base64.b64decode(p[0])).verify_and_hash_message()
                self.sent.append(p[0])
                raise ApiError("timeout")  # 응답을 못 받아도 재전송 없이 서명으로 확인
            return {"getBlockHeight": self.height, "getSignatureStatuses": {"value": [self.status]},
                    "getTransaction": {"meta": meta}}[method]
        b.rpc = rpc

    def test_actual_fill(self):
        self.status = {"err": None, "confirmationStatus": "confirmed"}
        tokens, cost = self.b.buy("M", 0.1)
        self.assertEqual((tokens, len(self.sent)), (777, 1))
        self.assertAlmostEqual(cost, 0.100005)

    def test_expired_and_failed(self):
        self.height = 200
        self.assertRaises(NotFilled, self.b.buy, "M", 0.1)
        self.status = {"err": "x"}
        self.assertRaises(NotFilled, self.b.buy, "M", 0.1)
        self.assertIsNone(self.s.get("pending"))

    def test_unknown_halts(self):
        self.assertRaises(UnknownFill, self.b.buy, "M", 0.1)
        self.assertTrue(self.s.get("pending"))


if __name__ == "__main__":
    unittest.main()
