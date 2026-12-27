"""외부 API 클라이언트 (표준 라이브러리만 사용)."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

SOL = "So11111111111111111111111111111111111111112"


class ApiError(Exception):
    """일시 장애, 요청 한도, 접속 불가. 가격이 0이라는 뜻이 아니다."""


class NoRoute(Exception):
    """API는 정상이지만 해당 토큰을 거래할 경로가 없음."""


class Http:
    def __init__(self, min_gap):
        self.min_gap = min_gap  # 호스트별 최소 요청 간격(초)
        self.last = {}

    def __call__(self, url, body=None, headers=None):
        host = urllib.parse.urlsplit(url).netloc
        gap = self.min_gap.get(host, 0.25)
        wait = self.last.get(host, 0) + gap - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        self.last[host] = time.monotonic()
        head = {"Accept": "application/json", "User-Agent": "memebot/1.0", **(headers or {})}
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            head["Content-Type"] = "application/json"
        try:
            with urllib.request.urlopen(
                urllib.request.Request(url, data=data, headers=head), timeout=15
            ) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", "replace")[:300]
            if e.code == 400 and any(
                k in text.upper() for k in ("NO_ROUTES_FOUND", "COULD_NOT_FIND_ANY_ROUTE", "NOT_TRADABLE")
            ):
                raise NoRoute(text) from None
            raise ApiError(f"{host} HTTP {e.code}: {text}") from None
        except (OSError, ValueError) as e:
            raise ApiError(f"{host}: {e}") from None


class Market:
    DEX = "https://api.dexscreener.com"
    RUG = "https://api.rugcheck.xyz"
    GECKO = "https://api.geckoterminal.com/api/v2/networks/solana"

    def __init__(self, http=None):
        self.key = os.environ.get("JUP_API_KEY", "")
        self.jup = "https://api.jup.ag" if self.key else "https://lite-api.jup.ag"
        self.http = http or Http(
            {"lite-api.jup.ag": 1.1, "api.jup.ag": 1.1, "api.dexscreener.com": 0.3, "api.rugcheck.xyz": 1.0,
             "api.geckoterminal.com": 2.5}
        )

    def jup_headers(self):
        return {"x-api-key": self.key} if self.key else {}

    def discover(self):
        """홍보 중인 토큰(DEX Screener)과 거래가 몰리는 풀의 토큰(GeckoTerminal) 주소."""
        mints, errors = [], []
        paths = ("/token-profiles/latest/v1", "/token-boosts/latest/v1", "/token-boosts/top/v1")
        for path in paths:
            try:
                rows = self.http(self.DEX + path)
            except ApiError as e:
                errors.append(str(e))
                continue
            for r in rows if isinstance(rows, list) else []:
                if r.get("chainId") == "solana" and r.get("tokenAddress"):
                    mints.append(r["tokenAddress"])
        pools = ("/trending_pools?duration=5m", "/trending_pools?duration=1h")
        for path in pools:
            try:
                rows = self.http(self.GECKO + path).get("data") or []
            except ApiError as e:
                errors.append(str(e))
                continue
            for r in rows:
                token = ((r.get("relationships") or {}).get("base_token") or {}).get("data") or {}
                mint = str(token.get("id", "")).removeprefix("solana_")
                if mint and mint != SOL:
                    mints.append(mint)
        if len(errors) == len(paths) + len(pools):
            raise ApiError("; ".join(errors))
        return list(dict.fromkeys(mints))

    def pairs(self, mints):
        """토큰별로 유동성이 가장 큰 거래쌍."""
        best = {}
        for i in range(0, len(mints), 30):
            rows = self.http(f"{self.DEX}/tokens/v1/solana/{','.join(mints[i:i + 30])}")
            for p in rows or []:
                mint = (p.get("baseToken") or {}).get("address")
                liq = (p.get("liquidity") or {}).get("usd") or 0
                old = best.get(mint)
                if mint in mints and (old is None or liq > ((old.get("liquidity") or {}).get("usd") or 0)):
                    best[mint] = p
        return best

    def security(self, mint):
        return self.http(f"{self.RUG}/v1/tokens/{mint}/report")

    def quote(self, src, dst, amount, slippage_bps=300):
        q = urllib.parse.urlencode(
            {"inputMint": src, "outputMint": dst, "amount": int(amount), "slippageBps": slippage_bps}
        )
        r = self.http(f"{self.jup}/swap/v1/quote?{q}", headers=self.jup_headers())
        try:
            if int(r["outAmount"]) <= 0:
                raise NoRoute("outAmount=0")
        except (KeyError, TypeError, ValueError):
            raise ApiError(f"예상과 다른 견적 응답: {str(r)[:200]}") from None
        return r

    def swap_tx(self, quote, owner, max_priority):
        r = self.http(
            f"{self.jup}/swap/v1/swap",
            {
                "quoteResponse": quote,
                "userPublicKey": owner,
                "wrapAndUnwrapSol": True,
                "dynamicComputeUnitLimit": True,
                "prioritizationFeeLamports": {
                    "priorityLevelWithMaxLamports": {"priorityLevel": "high", "maxLamports": max_priority}
                },
            },
            self.jup_headers(),
        )
        if not r.get("swapTransaction") or r.get("simulationError"):
            raise ApiError(f"스왑 생성 실패: {str(r.get('simulationError') or r)[:200]}")
        return r["swapTransaction"], r["lastValidBlockHeight"]
