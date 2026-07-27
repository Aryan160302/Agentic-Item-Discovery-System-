import json, random
from pathlib import Path
from collections import defaultdict, Counter
D = Path(__file__).parent
res = json.loads((D / "classified.json").read_text(encoding="utf-8"))
random.seed(42)

buckets = defaultdict(list)
for r in res.values():
    buckets[(r["part"], r["source"], r["verdict"])].append(r)

sample = []
for part in ["cable","rail","valve","devicenet","riepe","motor"]:
    for src in ["ours","hybrid"]:
        def take(verdict, k):
            items = buckets.get((part,src,verdict), [])
            random.shuffle(items)
            for r in items[:k]:
                sample.append({"id": r["id"], "part": part, "source": src,
                               "url": r["url"], "title": r.get("title"),
                               "my_verdict": r["verdict"]})
        take("product_live", 3)
        take("seller_page", 2)
        take("blocked", 1)
        take("directory", 1)

seen=set(); uniq=[]
for s in sample:
    if s["id"] in seen: continue
    seen.add(s["id"]); uniq.append(s)

(D / "audit_sample.json").write_text(json.dumps(uniq, ensure_ascii=False, indent=2), encoding="utf-8")
print("sample size:", len(uniq))
print("by verdict:", dict(Counter(s["my_verdict"] for s in uniq)))
print("by source:", dict(Counter(s["source"] for s in uniq)))
