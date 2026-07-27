import json, sys
from pathlib import Path
D = Path(__file__).parent
res = json.loads((D / "classified.json").read_text(encoding="utf-8"))
part = sys.argv[1]; src = sys.argv[2]
rows = [r for r in res.values() if r["part"]==part and r["source"]==src]
rows.sort(key=lambda r: (r["verdict"], r["url"]))
for r in rows:
    print(f"[{r['verdict']:12}] st={r.get('status')} conf={r.get('confidence')} kind={r.get('kind')}")
    print(f"   URL: {r['url'][:110]}")
    print(f"   title: {(r.get('title') or '')[:90]}  | h1: {(r.get('h1') or '')[:60]}")
    print(f"   reasons: {r.get('verdict_reasons')}")
    print()
