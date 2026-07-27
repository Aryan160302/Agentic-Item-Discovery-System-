"""Source OUR data from the actual running backend (localhost:8080).
Only today's runs (2026-07-23). Pull full product/seller detail per session."""
import json, requests
from pathlib import Path

BASE = "http://localhost:8080/api/v1"
OUTDIR = Path(__file__).parent
TODAY = "2026-07-23"

r = requests.get(f"{BASE}/sessions?per_page=100", timeout=30)
r.raise_for_status()
sessions = r.json()["sessions"]
print("total sessions returned:", len(sessions))

today = [s for s in sessions if str(s.get("created_at", "")).startswith(TODAY)]
print(f"\n=== TODAY ({TODAY}) SESSIONS: {len(today)} ===")
for s in today:
    print(f"{s['id']}  {s['created_at']}  P={s['product_count']:3} S={s['seller_count']:3}  {s['prompt'].strip()[:70]}")

# Pull full detail for each today session
full = {}
for s in today:
    sid = s["id"]
    d = requests.get(f"{BASE}/sessions/{sid}", timeout=60)
    if d.status_code != 200:
        print("  !! detail failed", sid, d.status_code); continue
    full[sid] = d.json()

(OUTDIR / "backend_today_full.json").write_text(json.dumps({"sessions": today, "full": full}, ensure_ascii=False, indent=2), encoding="utf-8")
print("\nsaved -> backend_today_full.json")

# Show detail schema for first
if full:
    k = next(iter(full))
    top = full[k]
    print("\ndetail top-level keys:", list(top.keys()))
    for key in ("products", "sellers"):
        if key in top and top[key]:
            print(f"{key}[0] keys:", list(top[key][0].keys()))
