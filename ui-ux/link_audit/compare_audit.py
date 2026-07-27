import json, sys
from pathlib import Path
# Windows consoles default to cp1252; audit titles contain non-latin1 chars.
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
D = Path(__file__).parent
res = json.loads((D / "classified.json").read_text(encoding="utf-8"))
byid = {int(k): v for k, v in res.items()} if all(str(k).lstrip('-').isdigit() for k in res) else {v["id"]: v for v in res.values()}

audit = {}
for i in (1,2,3):
    f = D / f"audit_result_{i}.json"
    if not f.exists():
        print("MISSING", f); continue
    try:
        arr = json.loads(f.read_text(encoding="utf-8"))
    except Exception as e:
        print("parse fail", f, e); continue
    for a in arr:
        audit[a["id"]] = a

print("audited items:", len(audit))
agree = dis = 0
disagreements = []
for aid, a in audit.items():
    mine = byid.get(aid)
    if not mine: 
        print("no mine for", aid); continue
    my_prod = (mine["verdict"] == "product_live")
    their_prod = bool(a.get("is_product_link"))
    if my_prod == their_prod:
        agree += 1
    else:
        dis += 1
        disagreements.append((aid, mine["part"], mine["source"], mine["verdict"], a.get("category"), their_prod, mine.get("title"), a.get("reason")))

print(f"\nis_product_link AGREEMENT: {agree}/{agree+dis} = {100*agree/(agree+dis):.1f}%")
print("\n=== DISAGREEMENTS ===")
for d in disagreements:
    aid,part,src,mv,tc,tp,title,reason = d
    print(f"id{aid} [{part}/{src}] mine={mv} (prod={mv=='product_live'}) | theirs={tc} (prod={tp})")
    print(f"    title: {(title or '')[:80]}")
    print(f"    their reason: {reason}")
