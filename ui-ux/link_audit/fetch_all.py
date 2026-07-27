"""Phase A — live fetch every surfaced link and capture product-page evidence.
This is the deterministic 'liveness + scrape' layer. Runs concurrently, saves
incrementally so partial progress survives interruptions."""
import json, re, time, threading
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlparse
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

D = Path(__file__).parent
inv = json.loads((D / "target_links.json").read_text(encoding="utf-8"))
links = inv["links"]
OUT = D / "fetch_results.json"

# part -> reference tokens to look for in title/body (lowercased)
REF = {
    "cable":     ["13-ebu13g04p", "ebu13g04p", "4g2,5", "4g2.5", "nexans", "13ebu13"],
    "rail":      ["1605-103-31", "1605103", "1605-103", "15x140", "rexroth"],
    "valve":     ["33vim5020", "vim5020", "dropsa"],
    "devicenet": ["devicenet", "device net", "22awg", "24awg", "120 ohm", "120ohm"],
    "riepe":     ["lpz/ii", "lpz ii", "lpzii", "riepe", "release agent"],
    "motor":     ["63-4p-b14", "63 4p", "b14", "ie2", "0,25kw", "0.25kw", "0,25 kw"],
}

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")

PRODUCT_HINTS = ["add to cart", "add to basket", "addtocart", "buy now", "in stock",
                 "out of stock", "aggiungi al carrello", "in den warenkorb", "sku",
                 "part number", "product-detail", "/product/", "/products/", "/p/",
                 "itemprop=\"price\"", "add-to-cart"]
DIR_HINTS = ["search results", "category", "catalog", "no results", "results for",
             "showing", "products found", "risultati", "categoria"]

def analyze(part, url, resp_text, final_url):
    t = resp_text.lower()
    title = ""
    mt = re.search(r"<title[^>]*>(.*?)</title>", resp_text, re.S | re.I)
    if mt:
        title = re.sub(r"\s+", " ", mt.group(1)).strip()[:300]
    # h1
    h1 = ""
    mh = re.search(r"<h1[^>]*>(.*?)</h1>", resp_text, re.S | re.I)
    if mh:
        h1 = re.sub(r"<[^>]+>", " ", mh.group(1))
        h1 = re.sub(r"\s+", " ", h1).strip()[:200]
    # meta description
    metad = ""
    mm = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\'](.*?)["\']', resp_text, re.S | re.I)
    if mm:
        metad = re.sub(r"\s+", " ", mm.group(1)).strip()[:250]
    # visible text snippet (strip scripts/styles/tags)
    body_only = re.sub(r"(?is)<(script|style|noscript|head)[^>]*>.*?</\1>", " ", resp_text)
    vis = re.sub(r"(?is)<[^>]+>", " ", body_only)
    vis = re.sub(r"&[a-z#0-9]+;", " ", vis)
    vis = re.sub(r"\s+", " ", vis).strip()
    snippet = vis[:900]

    jsonld_product = bool(re.search(r'"@type"\s*:\s*"?product"?', t))
    og_product = bool(re.search(r'property=["\']og:type["\']\s+content=["\']product', t))
    has_price = bool(re.search(r'itemprop=["\']price["\']', t)) or bool(re.search(r'"price"\s*:', t))
    cart = any(h in t for h in ["add to cart", "add to basket", "addtocart", "buy now",
                                "aggiungi al carrello", "in den warenkorb", "add-to-cart",
                                "в корзину", "купить"])
    breadcrumb = bool(re.search(r'breadcrumb', t))
    # strict RFQ / quote-request page (not a generic contact form)
    rfq = bool(re.search(r'<form', t)) and any(k in t for k in
              ["request a quote", "request quote", "get a quote", "rfq", "request for quotation",
               "richiedi un preventivo", "richiesta di offerta", "angebot anfordern", "anfrage",
               "get quote", "request pricing", "inquiry form", "enquiry form"])
    refs = REF.get(part, [])
    ref_hit = [r for r in refs if r in t]
    ref_in_title = [r for r in refs if r in (title.lower() + " " + h1.lower())]
    path = urlparse(final_url or url).path.lower()
    url_prod = any(seg in path for seg in ["/product", "/products/", "/p/", "/item", "/prod/", "-p-", "/dp/"])
    return {
        "title": title, "h1": h1, "meta_desc": metad, "snippet": snippet,
        "jsonld_product": jsonld_product, "og_product": og_product,
        "has_price": has_price, "cart": cart, "breadcrumb": breadcrumb, "rfq_form": rfq,
        "ref_hit": ref_hit, "ref_in_title": ref_in_title, "url_prod_path": url_prod,
        "text_len": len(resp_text),
    }

_lock = threading.Lock()
results = {}
if OUT.exists():
    try:
        results = json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:
        results = {}

def make_session():
    s = requests.Session()
    retry = Retry(total=1, backoff_factor=0.3, status_forcelist=[502, 503, 504])
    s.mount("http://", HTTPAdapter(max_retries=retry))
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.headers.update({"User-Agent": UA, "Accept-Language": "en,it,ru;q=0.8",
                      "Accept": "text/html,application/xhtml+xml"})
    return s

def fetch(link):
    lid = str(link["id"]); url = link["url"]; part = link["part"]
    if lid in results and results[lid].get("done"):
        return lid, results[lid]
    rec = {"id": link["id"], "part": part, "source": link["source"], "url": url,
           "kind": link.get("kind"), "tier": link.get("tier"),
           "hyb_match_type": link.get("match_type")}
    s = make_session()
    t0 = time.time()
    try:
        r = s.get(url, timeout=15, allow_redirects=True, stream=True)
        status = r.status_code
        ctype = r.headers.get("Content-Type", "")
        body = ""
        if "text" in ctype or "html" in ctype or ctype == "":
            chunk = r.raw.read(400_000, decode_content=True)
            body = chunk.decode(r.encoding or "utf-8", errors="replace") if isinstance(chunk, bytes) else str(chunk)
        r.close()
        rec.update({"status": status, "final_url": r.url, "content_type": ctype,
                    "elapsed": round(time.time() - t0, 2), "error": None})
        rec.update(analyze(part, url, body, r.url))
    except requests.exceptions.SSLError as e:
        rec.update({"status": None, "error": "SSL:" + str(e)[:120], "elapsed": round(time.time()-t0,2)})
    except requests.exceptions.ConnectTimeout:
        rec.update({"status": None, "error": "ConnectTimeout", "elapsed": round(time.time()-t0,2)})
    except requests.exceptions.ReadTimeout:
        rec.update({"status": None, "error": "ReadTimeout", "elapsed": round(time.time()-t0,2)})
    except requests.exceptions.ConnectionError as e:
        rec.update({"status": None, "error": "ConnErr:" + str(e)[:120], "elapsed": round(time.time()-t0,2)})
    except Exception as e:
        rec.update({"status": None, "error": type(e).__name__ + ":" + str(e)[:120], "elapsed": round(time.time()-t0,2)})
    finally:
        s.close()
    rec["done"] = True
    return lid, rec

todo = [l for l in links if not results.get(str(l["id"]), {}).get("done")]
print(f"total links={len(links)}  already done={len(links)-len(todo)}  to fetch={len(todo)}")

count = 0
save_every = 40
with ThreadPoolExecutor(max_workers=24) as ex:
    futs = {ex.submit(fetch, l): l for l in todo}
    for fut in as_completed(futs):
        lid, rec = fut.result()
        with _lock:
            results[lid] = rec
            count += 1
            if count % save_every == 0:
                OUT.write_text(json.dumps(results, ensure_ascii=False), encoding="utf-8")
                print(f"  ...{count}/{len(todo)} done")

OUT.write_text(json.dumps(results, ensure_ascii=False), encoding="utf-8")
print("SAVED ->", OUT, " total records:", len(results))

# quick liveness summary
alive = sum(1 for r in results.values() if isinstance(r.get("status"), int) and r["status"] < 400)
print("alive(<400):", alive, "/", len(results))
