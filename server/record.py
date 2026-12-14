"""Records newly created Solana pools (public GeckoTerminal API) so that Flinch rounds can be
baked from their first hour once it has passed. Appends one JSON line per pool to pools.jsonl."""
import json, time, urllib.request, os, sys
G = "https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=%d"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pools.jsonl")
seen = set()
if os.path.exists(OUT):
    for line in open(OUT):
        try: seen.add(json.loads(line)["address"])
        except Exception: pass
end = time.time() + float(sys.argv[1]) * 3600 if len(sys.argv) > 1 else time.time() + 36 * 3600
while time.time() < end:
    added = 0
    for page in (1, 2, 3):
        try:
            req = urllib.request.Request(G % page, headers={"accept": "application/json", "user-agent": "curl/8"})
            data = json.load(urllib.request.urlopen(req, timeout=30)).get("data", [])
        except Exception as e:
            data = []
        with open(OUT, "a") as f:
            for p in data:
                a = p["attributes"]
                if a["address"] in seen: continue
                seen.add(a["address"])
                f.write(json.dumps({
                    "address": a["address"], "name": a["name"], "created": a["pool_created_at"],
                    "dex": p["relationships"]["dex"]["data"]["id"],
                    "base": p["relationships"]["base_token"]["data"]["id"].split("_", 1)[1],
                    "quote": p["relationships"]["quote_token"]["data"]["id"].split("_", 1)[1],
                    "reserve_usd": a.get("reserve_in_usd"), "seen": int(time.time())}) + "\n")
                added += 1
        time.sleep(6)
    time.sleep(240)
