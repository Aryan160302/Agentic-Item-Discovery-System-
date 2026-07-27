"""Extract per-session products/sellers and their links from our combined report."""
import json, re
from pathlib import Path
from bs4 import BeautifulSoup

OURS = r"C:\Users\parzival\Downloads\iesse-supplier-scout-combined-report-1784802852246.html"
OUT = Path(__file__).parent / "ours_data.json"

soup = BeautifulSoup(Path(OURS).read_text(encoding="utf-8", errors="replace"), "html.parser")

sessions = []
for modal in soup.select("div.modal-overlay"):
    # prompt is first big div in modal-header
    header = modal.select_one(".modal-header")
    prompt = ""
    date = ""
    if header:
        divs = header.find_all("div")
        if divs:
            prompt = divs[0].get_text(strip=True)
        # date div contains "Search from ..."
        for d in header.find_all("div"):
            t = d.get_text(strip=True)
            if t.startswith("Search from"):
                date = t.replace("Search from", "").strip()
    body = modal.select_one(".modal-body")
    products = []
    sellers = []
    if body:
        cards = body.select(".card")
        for card in cards:
            name_el = card.select_one(".name")
            name = name_el.get_text(strip=True) if name_el else ""
            links = card.find_all("a", href=True)
            # product card has "View product page" link; seller card has website link
            prod_link = None
            website = None
            for a in links:
                txt = a.get_text(strip=True)
                href = a["href"]
                if "View product page" in txt:
                    prod_link = href
                elif href.startswith("mailto:"):
                    pass
                elif href.startswith("http"):
                    website = href
            match = None
            badge = card.select_one(".badge")
            if badge:
                mt = re.search(r"(\d+)%\s*Match", badge.get_text())
                if mt: match = int(mt.group(1))
            # seller name/location line
            seller_name = None
            for div in card.find_all("div"):
                t = div.get_text(strip=True)
                if t.startswith("Seller:"):
                    seller_name = t.replace("Seller:", "").split("Location:")[0].strip()
            if prod_link is not None:
                products.append({"name": name, "url": prod_link, "match_score": match, "seller_name": seller_name})
            elif website is not None or (name and not prod_link):
                # treat as seller card
                sellers.append({"name": name, "website": website})
    sessions.append({"prompt": prompt, "date": date, "products": products, "sellers": sellers})

print("=== OUR COMBINED REPORT ===")
print("num session modals:", len(sessions))
tot_p = tot_s = 0
for i, s in enumerate(sessions):
    np_, ns = len(s["products"]), len(s["sellers"])
    tot_p += np_; tot_s += ns
    p_urls = sum(1 for p in s["products"] if p["url"])
    s_urls = sum(1 for x in s["sellers"] if x["website"])
    print(f"\n[{i}] {s['prompt'][:80]!r}  date={s['date']}")
    print(f"    products={np_} (with url={p_urls})  sellers={ns} (with website={s_urls})")

print(f"\nTOTAL products={tot_p}  sellers={tot_s}")
Path(OUT).write_text(json.dumps(sessions, ensure_ascii=False, indent=2), encoding="utf-8")
print("saved ->", OUT)
