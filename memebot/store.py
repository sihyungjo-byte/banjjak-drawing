"""SQLite 저장소. 재시작해도 잔액·포지션·기록이 유지된다."""
import hashlib
import json
import sqlite3
import time

SCHEMA = """
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS positions(mint TEXT PRIMARY KEY, symbol TEXT, pair TEXT, tokens TEXT,
  cost REAL, value REAL, peak REAL, entry_liq REAL, opened REAL, no_route_since REAL, strategy TEXT);
CREATE TABLE IF NOT EXISTS trades(id INTEGER PRIMARY KEY, mint TEXT, symbol TEXT, cost REAL,
  proceeds REAL, opened REAL, closed REAL, reason TEXT, strategy TEXT);
CREATE TABLE IF NOT EXISTS signals(ts REAL, mint TEXT, symbol TEXT, score REAL, result TEXT);
"""


def strategy_id(cfg):
    """규칙이나 비용 가정을 바꾸면 이전 모의 성적은 새 규칙의 증거로 치지 않는다."""
    raw = json.dumps([cfg["strategy"], cfg["risk"], cfg["paper"]], sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()[:10]


class Store:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)

    def get(self, k, default=None):
        r = self.db.execute("SELECT v FROM kv WHERE k=?", (k,)).fetchone()
        return json.loads(r["v"]) if r else default

    def set(self, k, v):
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO kv VALUES(?,?)", (k, json.dumps(v)))

    def positions(self):
        return [dict(r) for r in self.db.execute("SELECT * FROM positions ORDER BY opened")]

    def trades(self, strategy=None):
        q, a = "SELECT * FROM trades", ()
        if strategy:
            q, a = q + " WHERE strategy=?", (strategy,)
        return [dict(r) for r in self.db.execute(q + " ORDER BY closed", a)]

    def open(self, p, cash):
        with self.db:
            self.db.execute(
                "INSERT INTO positions VALUES(:mint,:symbol,:pair,:tokens,:cost,:value,:peak,"
                ":entry_liq,:opened,NULL,:strategy)", p)
            self._after_fill(cash)

    def mark(self, mint, value, peak, no_route_since):
        with self.db:
            self.db.execute("UPDATE positions SET value=?,peak=?,no_route_since=? WHERE mint=?",
                            (value, peak, no_route_since, mint))

    def close(self, p, proceeds, reason, now, cash):
        with self.db:
            self.db.execute("DELETE FROM positions WHERE mint=?", (p["mint"],))
            self.db.execute(
                "INSERT INTO trades(mint,symbol,cost,proceeds,opened,closed,reason,strategy) VALUES(?,?,?,?,?,?,?,?)",
                (p["mint"], p["symbol"], p["cost"], proceeds, p["opened"], now, reason, p["strategy"]))
            self._after_fill(cash)

    def _after_fill(self, cash):
        # 잔액 변경과 미확정 주문 해제를 포지션 변경과 한 트랜잭션으로 묶는다.
        self.db.execute("INSERT OR REPLACE INTO kv VALUES('cash',?)", (json.dumps(cash),))
        self.db.execute("DELETE FROM kv WHERE k='pending'")

    def signal(self, mint, symbol, score, result, now=None):
        with self.db:
            self.db.execute("INSERT INTO signals VALUES(?,?,?,?,?)",
                            (now or time.time(), mint, symbol, score, result))
