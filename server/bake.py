"""Bakes Flinch rounds: one static JSON file per pool, holding the first hour of a real token's
price as 60 one-minute candles, plus what happened to it afterwards.

The phone never calls CoinGecko. It downloads these files, so playing costs no API credits and the
API key (if one is set here) never leaves the machine that runs this script.

Usage:
  python3 bake.py --from ../path/to/pools.jsonl      # pools written by the recorder
  python3 bake.py --pools <address>,<address>         # named pools
Optional: COINGECKO_API_KEY in the environment (and COINGECKO_PLAN=demo or pro) switches to the keyed
CoinGecko host, which is much faster. The key is read from the environment only and is never written anywhere.

Data by CoinGecko API (onchain / GeckoTerminal endpoints).
"""
import argparse
import datetime as dt
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request

KEY = os.environ.get("COINGECKO_API_KEY", "").strip()
# A free Demo key and a paid key use different hosts and headers. COINGECKO_PLAN is "demo" (default) or "pro".
PLAN = os.environ.get("COINGECKO_PLAN", "demo").strip().lower() if KEY else ""
BASE = {
    "pro": "https://pro-api.coingecko.com/api/v3/onchain",
    "demo": "https://api.coingecko.com/api/v3/onchain",
}.get(PLAN, "https://api.geckoterminal.com/api/v2")
KEY_HEADER = {"pro": "x-cg-pro-api-key", "demo": "x-cg-demo-api-key"}.get(PLAN)
# Seconds between calls. In practice the keyless host allows about 5 calls a minute.
PAUSE = {"pro": 0.4, "demo": 2.2}.get(PLAN, 12)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "rounds")
ROUND_MINUTES = 60

# A round has to be worth playing: enough minutes with trades, enough money moving, enough movement.
MIN_ACTIVE_MINUTES = 25  # low enough to keep tokens that died inside the hour: they are part of the truth
MIN_VOLUME_USD = 15_000
MIN_RANGE = 1.5
MAX_HIGH = 150  # a high above 150 times the first price is a bad first print, not a round


def get(path):
    headers = {"accept": "application/json", "user-agent": "flinch-bake/1"}
    if KEY_HEADER:
        headers[KEY_HEADER] = KEY
    for attempt in range(6):
        try:
            req = urllib.request.Request(BASE + path, headers=headers)
            with urllib.request.urlopen(req, timeout=30) as res:
                body = json.load(res)
            time.sleep(PAUSE)
            return body
        except urllib.error.HTTPError as err:
            if err.code == 429:
                time.sleep(30)
                continue
            if err.code == 404:
                return None
            raise
        except (urllib.error.URLError, TimeoutError):
            time.sleep(5)
    return None


def epoch(iso):
    return int(dt.datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc).timestamp())


def candles(pool, timeframe, before, limit):
    body = get(f"/networks/solana/pools/{pool}/ohlcv/{timeframe}?before_timestamp={before}&limit={limit}&currency=usd")
    if not body:
        return []
    rows = body["data"]["attributes"]["ohlcv_list"]
    return sorted(rows, key=lambda r: r[0])


def first_hour(pool, created):
    """60 one-minute candles from the minute the pool was created; empty minutes repeat the last close."""
    start = created - created % 60
    rows = {r[0]: r for r in candles(pool, "minute", start + ROUND_MINUTES * 60, ROUND_MINUTES + 5)}
    out, last, active, volume = [], None, 0, 0.0
    for i in range(ROUND_MINUTES):
        t = start + i * 60
        r = rows.get(t)
        if r:
            last = r[4]
            active += 1
            volume += r[5]
            out.append([r[1], r[2], r[3], r[4], r[5]])
        elif last is not None:
            out.append([last, last, last, last, 0.0])
        else:
            out.append(None)  # nothing traded yet
    # Start the round at the first trade, and pad the end so it is still 60 candles long.
    while out and out[0] is None:
        out.pop(0)
    if not out:
        return None, 0, 0.0
    while len(out) < ROUND_MINUTES:
        c = out[-1][3]
        out.append([c, c, c, c, 0.0])
    return out, active, volume


def afterwards(pool, created, base_price):
    """Price at fixed times after the round, as a multiple of the round's first price."""
    end = created + ROUND_MINUTES * 60
    now = int(time.time())
    rows = candles(pool, "hour", min(now, end + 49 * 3600), 60)
    def at(hours):
        target = created + hours * 3600
        if target > now:
            return None
        before = [r for r in rows if r[0] <= target]
        return round(before[-1][4] / base_price, 4) if before else None
    return {"h6": at(6), "h24": at(24), "h48": at(48)}


FLOOR = 0.00001


def rel(price, base):
    """Price as a multiple of the first price, kept above a tiny floor."""
    return max(FLOOR, round(price / base, 5))


def bake(pool, hint=None):
    info = get(f"/networks/solana/pools/{pool}?include=base_token,dex")
    if not info:
        return "missing"
    a = info["data"]["attributes"]
    created = epoch(a["pool_created_at"])
    if time.time() < created + (ROUND_MINUTES + 5) * 60:
        return "too young"
    rows, active, volume = first_hour(pool, created)
    if not rows:
        return "no trades"
    base = rows[0][0]
    high = max(r[1] for r in rows)
    low = min(r[2] for r in rows)
    if active < MIN_ACTIVE_MINUTES or volume < MIN_VOLUME_USD or high / low < MIN_RANGE:
        return f"dull (minutes {active}, volume {volume:.0f}, range {high / low:.2f})"
    if high / base > MAX_HIGH:
        return f"bad first print (high {high / base:.0f} times the first price)"
    token = next((x["attributes"] for x in info.get("included", []) if x["type"] == "token"), {})
    dex = next((x["attributes"]["name"] for x in info.get("included", []) if x["type"] == "dex"), "")
    price_now = float(a.get("base_token_price_usd") or 0)
    reserve_now = float(a.get("reserve_in_usd") or 0)
    volume_day = float((a.get("volume_usd") or {}).get("h24") or 0)
    after = afterwards(pool, created, base)
    after["now"] = round(price_now / base, 4) if base else None
    round_file = {
        "version": 1,
        "pool": pool,
        "created": a["pool_created_at"],
        "token": {"name": token.get("name"), "symbol": token.get("symbol"), "address": token.get("address")},
        "dex": dex,
        # USD price of the first print. Every candle is a multiple of it, so the app can turn a live USD price
        # into the same kind of multiple. Added after the first bake: older files lack it until --refresh.
        "first_price_usd": base,
        # Prices are multiples of the first price, so the file does not give the token away by its price.
        # Never zero: a token that goes to nothing still has a price the game can divide by.
        "candles": [[rel(o, base), rel(h, base), rel(l, base), rel(c, base), round(v, 2)] for o, h, l, c, v in rows],
        "hour": {"end": round(rows[-1][3] / base, 4), "high": round(high / base, 4), "low": round(low / base, 4), "volume_usd": round(volume, 2), "active_minutes": active},
        "after": after,
        "today": {"checked": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "liquidity_usd": round(reserve_now, 2), "volume_24h_usd": round(volume_day, 2)},
        "source": "Data by CoinGecko API",
    }
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, pool + ".json"), "w") as f:
        json.dump(round_file, f, separators=(",", ":"))
    return "baked"


def daily_map(pools, old):
    """One round per UTC day. Days already assigned keep their round, so a day never changes after it is played."""
    days = [(dt.date(2026, 12, 14) + dt.timedelta(days=i)).isoformat() for i in range(60)]
    daily = {d: p for d, p in old.items() if p in pools}
    used = set(daily.values())
    free = [p for p in sorted(pools, key=lambda p: hashlib.sha256(p.encode()).hexdigest()) if p not in used]
    for d in days:
        if d not in daily and free:
            daily[d] = free.pop(0)
    return dict(sorted(daily.items()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="source")
    ap.add_argument("--pools")
    ap.add_argument("--limit", type=int, default=40, help="most pools to try in one run")
    ap.add_argument("--refresh", action="store_true", help="bake the existing rounds again, to fill in what happened since")
    ap.add_argument("--bundle", help="also write every round into one JSON file, for shipping inside the app")
    args = ap.parse_args()
    pools = []
    if args.pools:
        pools += [p for p in args.pools.split(",") if p]
    if args.source:
        with open(args.source) as f:
            pools += [json.loads(line)["address"] for line in f if line.strip()]
    seen_path = os.path.join(HERE, "tried.json")
    tried = json.load(open(seen_path)) if os.path.exists(seen_path) else {}
    existing = sorted(p[:-5] for p in os.listdir(OUT) if p.endswith(".json") and p != "index.json") if os.path.isdir(OUT) else []
    if args.refresh:
        for pool in existing:
            print(pool[:8], "refresh:", bake(pool), flush=True)
    done = 0
    for pool in pools:
        if done >= args.limit:
            break
        if tried.get(pool) not in (None, "too young"):
            continue
        result = bake(pool)
        tried[pool] = result
        done += 1
        print(pool[:8], result, flush=True)
        with open(seen_path, "w") as f:
            json.dump(tried, f)
    baked = sorted(p[:-5] for p in os.listdir(OUT) if p.endswith(".json") and p != "index.json") if os.path.isdir(OUT) else []
    if baked:
        index_path = os.path.join(OUT, "index.json")
        old = json.load(open(index_path)).get("daily", {}) if os.path.exists(index_path) else {}
        index = {"rounds": baked, "daily": daily_map(baked, old), "source": "Data by CoinGecko API"}
        with open(index_path, "w") as f:
            json.dump(index, f)
        if args.bundle:
            rounds = [json.load(open(os.path.join(OUT, p + ".json"))) for p in baked]
            with open(args.bundle, "w") as f:
                json.dump({"rounds": rounds, "daily": index["daily"], "source": index["source"]}, f, separators=(",", ":"))
    print(f"{len(baked)} rounds in {OUT}")


if __name__ == "__main__":
    sys.exit(main())
