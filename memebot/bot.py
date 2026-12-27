"""매매 루프: 보유 포지션 관리가 항상 신규 매수보다 먼저다."""
import logging
import os
import time

from . import strategy
from .api import SOL, ApiError, NoRoute
from .broker import LAMPORTS, NotFilled
from .store import strategy_id

log = logging.getLogger("memebot")


class Bot:
    def __init__(self, cfg, market, store, broker, clock=time.time, stop_file="STOP"):
        self.cfg, self.m, self.s, self.b, self.clock = cfg, market, store, broker, clock
        self.c, self.r = cfg["strategy"], cfg["risk"]
        self.sid, self.stop_file = strategy_id(cfg), stop_file

    # ---- 보유 포지션 ----
    def manage(self):
        pos = self.s.positions()
        if not pos:
            return
        try:
            pairs = self.m.pairs([p["mint"] for p in pos])
        except ApiError as e:
            log.warning("유동성 조회 실패, 가격만으로 판단: %s", e)
            pairs = {}
        for p in pos:
            try:
                self._manage_one(p, pairs.get(p["mint"]))
            except (ApiError, NotFilled) as e:
                log.warning("%s 처리 실패, 다음 주기에 재시도: %s", p["symbol"], e)

    def _manage_one(self, p, pair):
        now = self.clock()
        try:
            value = int(self.m.quote(p["mint"], SOL, int(p["tokens"]))["outAmount"]) / LAMPORTS
            p["peak"] = max(p["peak"], value)
            self.s.mark(p["mint"], value, p["peak"], None)
            liq = strategy.num(((pair or {}).get("liquidity") or {}).get("usd"))
            reason = strategy.exit_reason(p, value, liq, now, self.c)
            if not reason:
                return
            proceeds = self.b.sell(p["mint"], int(p["tokens"]))
        except NoRoute:
            since = p["no_route_since"] or now
            self.s.mark(p["mint"], 0.0, p["peak"], since)
            if now - since >= self.c["no_route_writeoff_minutes"] * 60:
                self._close(p, 0.0, "매도 불가(전액 손실)")
            return
        self._close(p, proceeds, reason)

    def _close(self, p, proceeds, reason):
        cash = self._cash_after(proceeds)
        self.s.close(p, proceeds, reason, self.clock(), cash)
        log.info("매도 %s [%s] %+.4f SOL (%+.1f%%)", p["symbol"], reason,
                 proceeds - p["cost"], (proceeds / p["cost"] - 1) * 100)

    def _cash_after(self, delta):
        # 실전 잔액은 매 주기 지갑에서 다시 읽는다. 여기 값은 표시용이다.
        return (self.s.get("cash") or 0) + delta

    # ---- 위험 한도 ----
    def equity(self):
        return self.s.get("cash") + sum(p["value"] for p in self.s.positions())

    def entry_block(self):
        eq, day = self.equity(), int(self.clock() // 86400)
        start = self.s.get("day")
        if not start or start[0] != day:
            start = [day, eq]
            self.s.set("day", start)
        peak = max(self.s.get("equity_peak") or eq, eq)
        self.s.set("equity_peak", peak)
        if os.path.exists(self.stop_file):
            return "STOP 파일"
        if self.s.get("halted"):
            return "최대 낙폭 도달로 정지됨"
        if eq <= peak * (1 - self.r["max_drawdown_pct"] / 100):
            self.s.set("halted", True)
            return "최대 낙폭 도달"
        if eq <= start[1] * (1 - self.r["daily_loss_limit_pct"] / 100):
            return "일일 손실 한도"
        if len(self.s.positions()) >= self.r["max_positions"]:
            return "최대 보유 수"
        return None

    # ---- 신규 매수 ----
    def scan(self):
        block = self.entry_block()
        if block:
            log.info("신규 매수 중단: %s", block)
            return
        now = self.clock()
        cut = now - self.r["cooldown_hours"] * 3600
        skip = {p["mint"] for p in self.s.positions()} | {
            t["mint"] for t in self.s.trades() if t["closed"] > cut}
        mints = [m for m in self.m.discover() if m not in skip]
        ranked = []
        for mint, pair in self.m.pairs(mints).items():
            score, why = strategy.evaluate(pair, now, self.c)
            sym = str((pair.get("baseToken") or {}).get("symbol") or mint[:6])[:20]
            if why:
                self.s.signal(mint, sym, score, why, now)
            else:
                ranked.append((score, mint, sym, pair))
        ranked.sort(key=lambda x: -x[0])
        log.info("스캔 %d개, 1차 통과 %d개", len(mints), len(ranked))
        for score, mint, sym, pair in ranked[:5]:
            if self.entry_block():
                break
            try:
                result = self._try_buy(mint, sym, pair)
            except NoRoute:
                result = "거래 경로 없음"
            except NotFilled as e:
                result = "미체결"
                log.warning("%s 미체결: %s", sym, e)
            except ApiError as e:
                result = "API 오류"
                log.warning("%s 심사 중 오류: %s", sym, e)
            self.s.signal(mint, sym, score, result, now)

    def _try_buy(self, mint, sym, pair):
        size = self.equity() * self.r["position_pct"] / 100
        spare = self.s.get("cash")
        if self.b.live:
            size = min(size, self.cfg["live"]["max_position_sol"])
            spare -= self.cfg["live"]["reserve_sol"]
        if size <= 0 or size * 1.05 > spare:
            return "현금 부족"
        why = strategy.security_problem(self.m.security(mint), pair.get("pairAddress"), self.c)
        if why:
            return why
        # 사자마자 되팔 때의 손실. 가격 충격·거래세가 크거나 매도 경로가 없으면 걸러진다.
        lamports = int(size * LAMPORTS)
        tokens = int(self.m.quote(SOL, mint, lamports)["outAmount"])
        back = int(self.m.quote(mint, SOL, tokens)["outAmount"])
        if (1 - back / lamports) * 100 > self.c["max_roundtrip_loss_pct"]:
            return "왕복 비용 과다"
        tokens, cost = self.b.buy(mint, size)
        self.s.open({
            "mint": mint, "symbol": sym, "pair": pair.get("pairAddress"), "tokens": str(tokens),
            "cost": cost, "value": size, "peak": size, "entry_liq": float(pair["liquidity"]["usd"]),
            "opened": self.clock(), "strategy": self.sid}, self._cash_after(-cost))
        log.info("매수 %s %.4f SOL", sym, cost)
        return "매수"

    # ---- 루프 ----
    def step(self, do_scan):
        if self.b.live:
            self.s.set("cash", self.b.cash())
        self.manage()
        if do_scan:
            self.scan()

    def run(self, sleep=time.sleep):
        next_scan = 0
        while True:
            do_scan = time.monotonic() >= next_scan
            if do_scan:
                next_scan = time.monotonic() + self.cfg["scan_seconds"]
            try:
                self.step(do_scan)
            except ApiError as e:
                log.warning("API 오류, 다음 주기에 재시도: %s", e)
            sleep(self.cfg["position_seconds"])
