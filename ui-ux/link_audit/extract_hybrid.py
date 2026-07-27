"""Extract the embedded JSON data from the hybrid baseline report and dump
a normalized per-part link inventory."""
import json, re, sys
from pathlib import Path
from html.parser import HTMLParser

HYBRID = r"C:\Users\parzival\Downloads\hybrid-final-report 1.html"
OUT = Path(__file__).parent / "hybrid_data.json"

raw = Path(HYBRID).read_text(encoding="utf-8", errors="replace")

# The data lives in <script id="report-data" type="application/json">...</script>
m = re.search(r'<script[^>]*id="report-data"[^>]*>(.*?)</script>', raw, re.S)
if not m:
    print("report-data script not found"); sys.exit(1)
blob = m.group(1).strip()
# It is JSON, but was embedded as textContent (html-escaped?). Try direct parse.
try:
    data = json.loads(blob)
except json.JSONDecodeError:
    import html
    data = json.loads(html.unescape(blob))

parts = data.get("parts", [])
summary = data.get("summary", {})

print("=== HYBRID REPORT ===")
print("summary keys:", list(summary.keys()))
print("summary:", json.dumps(summary, indent=2)[:1500])
print("num parts:", len(parts))
if parts:
    p0 = parts[0]
    print("\npart[0] keys:", list(p0.keys()))
    print(json.dumps({k: (v if not isinstance(v, (list, dict)) else f"<{type(v).__name__} len={len(v)}>") for k, v in p0.items()}, indent=2))
    # dig into candidate/seller structure
    for key in ("candidates", "sellers", "products", "results"):
        if key in p0 and isinstance(p0[key], list) and p0[key]:
            print(f"\npart[0].{key}[0] keys:", list(p0[key][0].keys()))
            print(json.dumps(p0[key][0], indent=2)[:1200])

Path(OUT).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
print("\nsaved raw ->", OUT)
print("\n=== ALL PART NAMES ===")
for i, p in enumerate(parts):
    name = p.get("part_name") or p.get("name") or p.get("query") or p.get("title") or list(p.values())[0]
    print(f"{i}: {name}")
