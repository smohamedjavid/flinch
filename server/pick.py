"""Picks which recorded pools are worth baking into rounds.

Most new pools never trade enough to make a round. This asks for 30 pools per call and keeps the
ones that have moved real money since they were created, so the baker does not waste calls.

Usage:
  python3 pick.py ../path/to/pools.jsonl [how many pools to check] >> candidates.jsonl
Pools are checked in a fixed shuffled order and kept pools are written as they are found, so the
output is a random sample of the busy pools however early the run is stopped. Nothing is ranked or
hand-picked: winners and losers come through at the rate they really happen.

Data by CoinGecko API (onchain / GeckoTerminal endpoints).
"""
import hashlib
import json
import sys
import time

from bake import epoch, get

MIN_AGE_HOURS = 7  # old enough that "after 6 hours" is known
MIN_VOLUME_USD = 40_000
BATCH = 30


def main():
    now = time.time()
    with open(sys.argv[1]) as f:
        rows = [json.loads(line) for line in f if line.strip()]
    old = [r["address"] for r in rows if now - epoch(r["created"][:19] + "Z") >= MIN_AGE_HOURS * 3600]
    old.sort(key=lambda a: hashlib.sha256(a.encode()).hexdigest())
    if len(sys.argv) > 2:
        old = old[: int(sys.argv[2])]
    print(f"{len(rows)} recorded, checking {len(old)}", file=sys.stderr, flush=True)
    kept = 0
    for i in range(0, len(old), BATCH):
        body = get("/networks/solana/pools/multi/" + ",".join(old[i : i + BATCH]))
        for pool in (body or {}).get("data", []):
            a = pool["attributes"]
            volume = float((a.get("volume_usd") or {}).get("h24") or 0)
            if volume >= MIN_VOLUME_USD:
                kept += 1
                print(json.dumps({"address": a["address"], "volume_usd": round(volume)}), flush=True)
        if (i // BATCH) % 5 == 0:
            print(f"{i + BATCH}/{len(old)} checked, {kept} kept", file=sys.stderr, flush=True)
    print(f"done, {kept} kept", file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
