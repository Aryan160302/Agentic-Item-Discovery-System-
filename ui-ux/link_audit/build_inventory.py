"""Build the unified link inventory for the 6 overlapping parts.
OURS: from the running backend (today's sessions).
HYBRID: from hybrid_inventory.json (baseline report)."""
import json
from pathlib import Path
from urllib.parse import urlparse

D = Path(__file__).parent

# part_key -> (our session id, hybrid code, label)
MAP = [
    ("cable",     "e3485219-4eee-417b-b134-8e0cd3575dd5", "CC72100016", "CAVO 4G2,5 POSA MOBILE / NEXANS 13-EBU13G04P"),
    ("rail",      "f01361f9-45fa-4d02-aaf8-846b964488fd", "2914A0100",  "RAIL 15x140 / BOSCH-REXROTH 1605-103-31"),
    ("valve",     "c31b4c2a-4f5a-4f43-a3ef-ef36d5347595", "CCCL450002", "VALVOLA DOSATRICE 33VIM5020 / DROPSA"),
    ("devicenet", "cca11151-c6b3-4889-9650-ee4e0babac4e", "2131A0319",  "DEVICE NET CHAIN CABLE 120 Ohm"),
    ("riepe",     "6ac4f0f3-5afd-4180-b9fb-0d185f43a81f", "AS38300001", "Release agent spraying unit LPZ/II - Riepe"),
    ("motor",     "d89922a4-6c00-4985-9540-25423acfa5cb", "CCD4200108", "MOTOR 63-4P-B14 0,25kW IE2"),
]

def host(u):
    try:
        h = urlparse(u).netloc.lower()
        return h[4:] if h.startswith("www.") else h
    except Exception:
        return ""

backend = json.loads((D / "backend_today_full.json").read_text(encoding="utf-8"))["full"]
hybrid = {c["code"]: c for c in json.loads((D / "hybrid_inventory.json").read_text(encoding="utf-8"))}

links = []   # every link to verify
parts_meta = []

for key, sid, code, label in MAP:
    sess = backend[sid]
    # OURS product links
    our_prod = []
    seen = set()
    for p in sess.get("products", []):
        u = (p.get("url") or "").strip()
        if u and u.startswith("http") and u not in seen:
            seen.add(u)
            our_prod.append({"url": u, "title": p.get("title"), "match_score": p.get("matchScore"), "kind": "product"})
    # OURS seller links (website/url)
    our_sell = []
    for s in sess.get("sellers", []):
        u = (s.get("url") or "").strip()
        if u and u.startswith("http") and u not in seen:
            seen.add(u)
            our_sell.append({"url": u, "title": s.get("name"), "kind": "seller"})

    # HYBRID candidate listing_urls
    hc = hybrid[code]
    hyb = []
    hseen = set()
    for c in hc["candidates"]:
        u = (c.get("listing_url") or "").strip()
        if u and u.startswith("http") and u not in hseen:
            hseen.add(u)
            hyb.append({
                "url": u, "title": c.get("listing_title"), "domain": c.get("domain"),
                "tier": c.get("tier"), "match_type": c.get("match_type"),
                "overall_score": c.get("overall_score"),
                "authorization_status": c.get("authorization_status"),
                "kind": "candidate",
            })

    parts_meta.append({
        "key": key, "label": label, "our_session": sid, "hybrid_code": code,
        "ours_products": len(our_prod), "ours_sellers": len(our_sell),
        "ours_total": len(our_prod) + len(our_sell),
        "hybrid_total": len(hyb),
        "hybrid_raw_candidates": hc["num_candidates"],
    })

    for item in our_prod + our_sell:
        links.append({"part": key, "source": "ours", **item})
    for item in hyb:
        links.append({"part": key, "source": "hybrid", **item})

# assign stable id
for i, l in enumerate(links):
    l["id"] = i

(D / "target_links.json").write_text(json.dumps({"parts": parts_meta, "links": links}, ensure_ascii=False, indent=2), encoding="utf-8")

print("=== 6 OVERLAPPING PARTS — LINK INVENTORY ===")
print(f"{'part':10} {'ours_prod':9} {'ours_sell':9} {'ours_tot':8} {'hybrid':7} {'hyb_raw':7}")
to=ho=0
for m in parts_meta:
    print(f"{m['key']:10} {m['ours_products']:9} {m['ours_sellers']:9} {m['ours_total']:8} {m['hybrid_total']:7} {m['hybrid_raw_candidates']:7}")
    to += m['ours_total']; ho += m['hybrid_total']
print(f"{'TOTAL':10} {'':9} {'':9} {to:8} {ho:7}")
print(f"\nTOTAL LINKS TO VERIFY: {len(links)}  (ours={to}, hybrid={ho})")
