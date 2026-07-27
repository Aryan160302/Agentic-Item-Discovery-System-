"""Phase B — emulate the deep-research VERIFICATION AGENT judgment on live evidence.

For every surfaced link decide, from concrete live evidence (not snippets):
  product_live   -> live page that is a specific purchasable PRODUCT listing
  seller_page    -> live business/distributor page, no direct product listing
  directory      -> live category/search/index listing (many products, not one)
  form           -> live RFQ/inquiry form page
  unknown_live   -> live but insufficient evidence to classify
  dead           -> not reachable / 4xx / 5xx / SSL / timeout

An "ACTUAL PRODUCT LINK" == product_live.
Verifier discipline: a product verdict requires a live page AND at least one
concrete product-detail signal; part-reference corroboration raises confidence,
its absence on an otherwise product-shaped page is noted as a concern.
"""
import json, re
from pathlib import Path
from urllib.parse import urlparse

D = Path(__file__).parent
res = json.loads((D / "fetch_results.json").read_text(encoding="utf-8"))

MARKETPLACE = {"indiamart.com","tradeindia.com","exportersindia.com","justdial.com",
    "alibaba.com","made-in-china.com","amazon.in","amazon.com","flipkart.com",
    "ebay.com","aliexpress.com","ebay.it","ebay.de"}

# Per-part regex for a SPECIFIC product model / part-number (NOT a brand name).
# A page whose TITLE or H1 contains one of these is presenting that specific
# product -> product page. Brand-only matches are deliberately excluded because
# every page of a brand's site would otherwise look like a product.
MODEL_RE = {
    "cable":     r"ebu13g04p|13[-\s]?ebu13|13ebu13",
    "rail":      r"1605[-\s]?103[-\s]?31|1605103|1605[-\s]?103|\b15\s?x\s?140\b|r20451033|r2045\d|mgw[-\s]?15",
    "valve":     r"33\s?vim\s?\d{2,4}|\bvim\s?\d{2,4}\b|\b1vm\b|33v[-\s]?m\d|\bag+6\b|33v\s*inject",
    "devicenet": r"80068[024]|1x2x22\s*awg|22awg.{0,6}24awg|device\s?net.{0,20}(cable|awg)",
    "riepe":     r"lpz\s?[/\-]?\s?ii|lpzii|lpz\s?[/\-]?\s?11|lpz11",
    "motor":     r"63[-\s]?c?\s?4\s?p.{0,22}b14|63[-\s]?4p[-\s]?b14|bn?63\s?c?\s?4|m20630254|63c4fdb14|\bb14\b.{0,25}(0[,\.]25\s?kw|ie2)|(0[,\.]25\s?kw).{0,25}\bb14\b",
}
# generic brand tokens — weak, NOT sufficient on their own to call a page a product
BRAND = {"cable":["nexans"],"rail":["rexroth","bosch"],"valve":["dropsa"],
         "devicenet":["belden","helukabel","lapp"],"riepe":["riepe"],"motor":["bonfiglioli","siemens","abb"]}
# titles that indicate a listing/index/home rather than one specific product
LISTING_TITLE = ["archiv", "category", "categoria", "catalog", "search results",
    "risultati", "suchergebnis", "b2b marketplace", "manufacturers", "suppliers",
    "distributor", "exporters", "directory", "all products", "product range",
    "product list", "shop essentials", "home page", "homepage", "welcome to"]
import re as _re
_model_c = {k: _re.compile(v, _re.I) for k, v in MODEL_RE.items()}

def model_in(part, text):
    rx = _model_c.get(part)
    return bool(rx and text and rx.search(text))

def brand_in(part, text):
    tl = (text or "").lower()
    return any(b in tl for b in BRAND.get(part, []))

def host(u):
    try:
        h = urlparse(u).netloc.lower()
        return h[4:] if h.startswith("www.") else h
    except Exception:
        return ""

def classify(r):
    st = r.get("status")
    reasons = []
    # ---- liveness gate (verifier: dead links cannot corroborate an offer) ----
    if not isinstance(st, int):
        err = (r.get("error") or "no response")
        if err.startswith("SSL"):
            return "conn_error", 0.9, ["SSL failure — unverifiable"]
        if "Timeout" in err or "timed out" in err:
            return "conn_error", 0.9, ["timeout — unverifiable"]
        if err.startswith("MissingSchema") or err.startswith("Invalid"):
            return "hard_dead", 0.9, ["malformed URL"]
        return "conn_error", 0.85, [err[:60] + " — unverifiable"]
    if st in (404, 410, 400):
        return "hard_dead", 0.95, [f"HTTP {st} — page gone"]
    if st in (403, 401, 429, 406, 498, 468):
        return "blocked", 0.9, [f"HTTP {st} — bot-blocked, page likely exists but content unverifiable"]
    if 500 <= st < 600:
        return "server_error", 0.85, [f"HTTP {st} — server error, unverifiable"]
    if 300 <= st < 400:
        reasons.append(f"redirect {st}")

    title = (r.get("title") or "")
    tl = title.lower()
    jsonld = r.get("jsonld_product"); og = r.get("og_product")
    price = r.get("has_price"); cart = r.get("cart"); bc = r.get("breadcrumb")
    urlp = r.get("url_prod_path"); rfq = r.get("rfq_form")
    ref_hit = r.get("ref_hit") or []; ref_title = r.get("ref_in_title") or []
    tlen = r.get("text_len") or 0
    h = host(r.get("final_url") or r["url"])
    fu = r.get("final_url") or r["url"]
    path = urlparse(fu).path
    pl = path.lower()
    is_home = path in ("", "/") or len(path) < 3
    is_marketplace = any(h == m or h.endswith("." + m) for m in MARKETPLACE)

    # very small pages that are alive but empty-ish
    if tlen < 400 and not (jsonld or og):
        return "unknown_live", 0.5, ["thin/empty page body"]

    # signals
    strong = sum(bool(x) for x in (jsonld, og))
    med = sum(bool(x) for x in (cart, price, urlp))
    prod_score = strong*2 + med

    dir_markers = any(k in tl for k in ["search results","risultati della ricerca",
                        "category","categoria","catalog","katalog","collection",
                        "shop all","all products","product category","suchergebnisse",
                        "archiv","archives","directory","marketplace","b2b portal"])
    listing_title = any(k in tl for k in LISTING_TITLE)
    search_url = any(k in pl for k in ["/search","/cerca","/suche","/catalogsearch",
                        "/category/","/categoria/","/cat/","/c/","/collections/","/shop/","?q=","?s=","/archive"])
    # brand / category / product-family index URL (a listing, never one product)
    brand_page = bool(re.search(r"/(our-brands|our-products|brands|brand|manufacturers|"
                                r"product-category|product-categories|categories)(/|$)", pl))
    # a SPECIFIC-item URL: a numeric/slug item id or an explicit item segment.
    # NOTE: deliberately excludes the loose `urlp` flag, which also matches bare
    # /products/ family paths (e.g. /roller-rail-systems) and over-calls products.
    specific_item = bool(re.search(r"/(prodotto|produkt|artikel|articolo|item|dp|pd)/", pl)) \
               or bool(re.search(r"[-_/][0-9]{4,}(\.html?)?$", pl)) or bool(re.search(r"/[^/]+-p-?\d+", pl))
    # broad item hint (kept for schema-backed reasoning only)
    item_url = urlp or specific_item

    # specific product model named in the title/H1  (strong, part-specific token)
    title_h1 = (title + " || " + (r.get("h1") or ""))
    model_title = model_in(r["part"], title_h1)
    model_snip = model_in(r["part"], (r.get("snippet") or ""))
    # on-target relevance: the SPECIFIC target model/part-no is referenced here
    target_ref = model_title or model_snip

    # unrendered JS shell / PDP render error -> content not actually readable, so
    # cart/price/schema markers are not trustworthy (id214: Bosch Rexroth store).
    h1raw = (r.get("h1") or "")
    render_broken = ("{{" in h1raw) or ("{{" in title) \
        or ("renderingerror" in h1raw.lower()) or ("pdprendering" in h1raw.lower())

    # company / trader / reseller listing markers -> a directory-like company page
    # (IndiaMART-style), never a single product even if a model is in the title
    # (id669: "... Release Agent Trader - Retailer from Bengaluru").
    trader_markers = ["trader", "retailer from", "- retailer", "wholesaler",
        "wholesale trader", "distributor from", "manufacturer from", "supplier from",
        "exporter", "service provider", "authorized dealer", "authorised dealer"]
    trader_listing = any(k in tl for k in trader_markers)

    schema = bool(jsonld or og)
    strong_schema = bool(jsonld and og)

    # ---- PRODUCT: a live, single product-detail page for a SPECIFIC item.
    # Matches the verification-agent definition: the page qualifies as a product
    # link even if it is an adjacent/wrong part; on-target relevance is tracked
    # separately via `target_ref`. Homepages, unrendered shells, category/search
    # listings and company/trader pages never qualify.
    is_product = False
    if is_home or render_broken or trader_listing or brand_page:
        is_product = False
    elif listing_title and not (model_title or strong_schema):
        is_product = False                                  # explicit listing/index title
    elif model_title and not search_url:
        is_product = True                                   # exact target model in title/H1
    elif cart and price:
        is_product = True                                   # unambiguous commerce (cart + price)
    elif strong_schema and (cart or price or specific_item):
        is_product = True                                   # Product schema + purchase/specific-item signal
    elif schema and specific_item:
        is_product = True                                   # product schema on a specific-item URL
    elif is_marketplace and specific_item:
        is_product = True                                   # marketplace item page
    elif urlp and specific_item and not search_url:
        is_product = True                                   # dedicated /product/ path + specific item id

    if is_product:
        conf = min(0.96, 0.5 + 0.13*prod_score + (0.2 if model_title else 0)
                   + (0.1 if (cart and price) else 0) + (0.06 if target_ref else 0))
        if model_title: reasons.append("specific model/part-no in title/H1")
        if jsonld: reasons.append("JSON-LD Product schema")
        if og: reasons.append("og:type=product")
        if cart: reasons.append("cart/buy control")
        if price: reasons.append("price markup")
        if item_url or urlp: reasons.append("specific-item URL path")
        if (not model_title) and model_snip: reasons.append("model referenced in page body")
        if not target_ref: reasons.append("NOTE: product page but target part not confirmed")
        return "product_live", round(conf, 2), reasons

    # ---- FORM: genuine RFQ / quote-request page (not a generic contact form) ----
    if rfq:
        return "form", 0.7, ["RFQ / request-a-quote form"]

    # ---- DIRECTORY / SEARCH / CATEGORY listing ----
    if dir_markers or search_url or brand_page or trader_listing:
        reasons.append("category/search/brand/company listing (not a single product)")
        if ref_hit: reasons.append(f"part ref present:{ref_hit}")
        return "directory", 0.72, reasons

    if is_home:
        reasons.append("homepage / root, no product detail")
        return "seller_page", 0.7, reasons

    # ---- live business/seller page, no product-detail markers ----
    reasons.append("live page, no product-detail markers")
    if ref_hit: reasons.append(f"part ref present:{ref_hit}")
    return "seller_page", 0.6, reasons

for lid, r in res.items():
    verdict, conf, reasons = classify(r)
    r["verdict"] = verdict
    r["confidence"] = conf
    r["verdict_reasons"] = reasons
    # on-target relevance: does the specific target model/part-no actually appear?
    tgt = model_in(r["part"], (r.get("title", "") + " || " + (r.get("h1") or "")
                               + " " + (r.get("snippet") or "")))
    r["target_match"] = bool(tgt)
    r["on_target_product"] = (verdict == "product_live") and bool(tgt)

(D / "classified.json").write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")

# ---- aggregate part-wise ----
from collections import defaultdict
agg = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))  # part -> source -> verdict -> n
ontarget = defaultdict(lambda: defaultdict(int))                  # part -> source -> n on-target products
for r in res.values():
    agg[r["part"]][r["source"]][r["verdict"]] += 1
    if r.get("on_target_product"):
        ontarget[r["part"]][r["source"]] += 1

VERDICTS = ["product_live","seller_page","directory","form","unknown_live","blocked","conn_error","server_error","hard_dead"]
print(f"{'PART':10} {'SRC':6} {'tot':4} " + " ".join(f"{v[:7]:>8}" for v in VERDICTS) + "  ontgt")
tot = defaultdict(lambda: defaultdict(int))
tot_ont = defaultdict(int)
for part in ["cable","rail","valve","devicenet","riepe","motor"]:
    for src in ["ours","hybrid"]:
        d = agg[part][src]
        n = sum(d.values())
        ot = ontarget[part][src]
        print(f"{part:10} {src:6} {n:4} " + " ".join(f"{d.get(v,0):>8}" for v in VERDICTS) + f"  {ot:>4}")
        for v in VERDICTS: tot[src][v]+=d.get(v,0)
        tot_ont[src] += ot
print("-"*120)
for src in ["ours","hybrid"]:
    n = sum(tot[src].values())
    print(f"{'TOTAL':10} {src:6} {n:4} " + " ".join(f"{tot[src].get(v,0):>8}" for v in VERDICTS) + f"  {tot_ont[src]:>4}")
    pl = tot[src]['product_live']
    ot = tot_ont[src]
    verifiable = n - tot[src]['blocked'] - tot[src]['conn_error'] - tot[src]['server_error']
    print(f"   -> product_live={pl}  /total={n} ({100*pl/n:.1f}%)  /verifiable={verifiable} ({100*pl/verifiable:.1f}%)")
    print(f"   -> on-target product={ot}  /total={n} ({100*ot/n:.1f}%)  /verifiable={verifiable} ({100*ot/verifiable:.1f}%)")
