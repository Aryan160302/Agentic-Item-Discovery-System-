import json
from collections import Counter, defaultdict
from pathlib import Path
D = Path(__file__).parent
res = json.loads((D / "classified.json").read_text(encoding="utf-8"))

by_src = defaultdict(Counter)
status_by_src = defaultdict(Counter)
for r in res.values():
    if r["verdict"] != "dead":
        continue
    src = r["source"]
    st = r.get("status")
    if isinstance(st, int):
        status_by_src[src][st] += 1
    else:
        err = (r.get("error") or "unknown").split(":")[0].split("(")[0][:20]
        by_src[src][err] += 1

for src in ["ours", "hybrid"]:
    print(f"\n=== {src} DEAD breakdown ===")
    print(" HTTP statuses:", dict(status_by_src[src]))
    print(" errors:", dict(by_src[src]))
    # classify: hard-dead (404/410/DNS/NameResolution) vs blocked (403/429/5xx/timeout)
    hard = status_by_src[src].get(404,0)+status_by_src[src].get(410,0)+status_by_src[src].get(400,0)
    blocked = status_by_src[src].get(403,0)+status_by_src[src].get(429,0)+status_by_src[src].get(401,0)
    server = sum(v for k,v in status_by_src[src].items() if 500<=k<600)
    print(f" hard-dead(404/410/400)={hard}  blocked(403/429/401)={blocked}  server5xx={server}  conn/timeout/ssl={sum(by_src[src].values())}")
