"""주문 체결. PaperBroker는 실제 견적으로 모의 체결하고, LiveBroker만 실제 돈을 쓴다."""
import base64
import json
import os
import time

from .api import SOL, ApiError

LAMPORTS = 1_000_000_000


class NotFilled(Exception):
    """주문이 체결되지 않은 것이 확실함."""


class UnknownFill(Exception):
    """체결 여부를 알 수 없음. 중복 주문을 막기 위해 봇을 멈춰야 한다."""


class PaperBroker:
    live = False

    def __init__(self, market, store, cfg, sleep=time.sleep):
        self.m, self.s, self.c, self.sleep = market, store, cfg["paper"], sleep
        if store.get("cash") is None:
            store.set("cash", self.c["start_sol"])

    def cash(self):
        return self.s.get("cash")

    def _fill(self, src, dst, amount):
        self.sleep(self.c["latency_seconds"])  # 신호와 체결 사이의 가격 변화를 반영
        out = int(self.m.quote(src, dst, amount)["outAmount"])
        return out * (10_000 - self.c["adverse_bps"]) // 10_000

    def buy(self, mint, sol):
        """(받은 토큰 수량, 실제로 든 SOL)"""
        tokens = self._fill(SOL, mint, int(sol * LAMPORTS))
        return tokens, sol + self.c["network_fee_sol"] + self.c["account_rent_sol"]

    def sell(self, mint, tokens):
        """받은 SOL (수수료 차감 후)"""
        return self._fill(mint, SOL, tokens) / LAMPORTS - self.c["network_fee_sol"]


class LiveBroker:
    live = True

    def __init__(self, market, store, cfg, sleep=time.sleep):
        from solders.keypair import Keypair

        self.m, self.s, self.c, self.sleep = market, store, cfg["live"], sleep
        self.rpc_url = os.environ["SOLANA_RPC_URL"]
        with open(os.environ["MEMEBOT_KEYPAIR"], encoding="utf-8") as f:
            self.kp = Keypair.from_bytes(bytes(json.load(f)))
        self.owner = str(self.kp.pubkey())

    def rpc(self, method, *params):
        r = self.m.http(self.rpc_url, {"jsonrpc": "2.0", "id": 1, "method": method, "params": list(params)})
        if r.get("error"):
            raise ApiError(f"RPC {method}: {str(r['error'])[:200]}")
        return r["result"]

    def cash(self):
        return self.rpc("getBalance", self.owner, {"commitment": "confirmed"})["value"] / LAMPORTS

    def _swap(self, src, dst, amount):
        from solders.message import to_bytes_versioned
        from solders.transaction import VersionedTransaction

        quote = self.m.quote(src, dst, amount, self.c["slippage_bps"])
        raw, last_height = self.m.swap_tx(quote, self.owner, self.c["max_priority_fee_lamports"])
        msg = VersionedTransaction.from_bytes(base64.b64decode(raw)).message
        if msg.header.num_required_signatures != 1 or str(msg.account_keys[0]) != self.owner:
            raise NotFilled("예상과 다른 서명 구조의 트랜잭션이라 서명하지 않음")
        tx = VersionedTransaction.populate(msg, [self.kp.sign_message(to_bytes_versioned(msg))])
        sig = str(tx.signatures[0])
        payload = base64.b64encode(bytes(tx)).decode()

        # 전송 전에 기록한다. 도중에 꺼져도 다음 시작 때 미확정 주문을 알 수 있다.
        self.s.set("pending", {"signature": sig, "src": src, "dst": dst, "amount": str(amount)})
        try:
            self.rpc("sendTransaction", payload, {"encoding": "base64", "maxRetries": 5})
        except ApiError:
            pass  # 오류가 나도 전파됐을 수 있으므로 아래에서 서명으로 확인
        return self._confirm(sig, last_height)

    def _confirm(self, sig, last_height):
        for _ in range(90):
            self.sleep(2)
            try:
                # 높이를 먼저 읽어야 만료 직전 체결을 놓치지 않는다.
                height = self.rpc("getBlockHeight", {"commitment": "confirmed"})
                st = self.rpc("getSignatureStatuses", [sig], {"searchTransactionHistory": True})["value"][0]
                if st and st.get("err"):
                    self.s.set("pending", None)
                    raise NotFilled(f"체인에서 실패: {st['err']}")
                if st and st.get("confirmationStatus") in ("confirmed", "finalized"):
                    tx = self.rpc("getTransaction", sig, {
                        "encoding": "jsonParsed", "commitment": "confirmed", "maxSupportedTransactionVersion": 0})
                    if tx:
                        return tx["meta"]
                elif not st and height > last_height + 20:
                    self.s.set("pending", None)
                    raise NotFilled("유효기간 만료, 체결 안 됨")
            except ApiError:
                continue
        raise UnknownFill(sig)

    def _token_delta(self, meta, mint):
        def total(rows):
            return sum(int(b["uiTokenAmount"]["amount"]) for b in rows or []
                       if b["mint"] == mint and b.get("owner") == self.owner)
        return total(meta["postTokenBalances"]) - total(meta["preTokenBalances"])

    @staticmethod
    def _sol_delta(meta):
        return (meta["postBalances"][0] - meta["preBalances"][0]) / LAMPORTS

    def buy(self, mint, sol):
        meta = self._swap(SOL, mint, int(sol * LAMPORTS))
        return self._token_delta(meta, mint), -self._sol_delta(meta)

    def sell(self, mint, tokens):
        return self._sol_delta(self._swap(mint, SOL, tokens))
