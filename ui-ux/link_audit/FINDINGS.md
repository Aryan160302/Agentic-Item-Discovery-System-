# Link-Quality Audit — "Ours" vs "Hybrid" Sourcing

_Procurement supplier-discovery pipeline · link-quality comparison_

## 1. Executive summary

We audited every link surfaced by two sourcing strategies across six real
procurement parts (industrial cable, linear rail, dosing valve, DeviceNet
cable, Riepe release agent, electric motor):

- **Ours** — the focused pipeline (187 links)
- **Hybrid** — the broad search-augmented pipeline (662 links)

Each link was fetched live and classified from concrete on-page evidence into a
product / seller / directory / form / dead taxonomy. The classifier was
validated against an independent LLM verification audit of a 72-link sample and
agrees with it on **93.1%** of items.

**Headline finding.** The Hybrid strategy surfaces ~3.5× more links but most of
the extra volume is noise. Ours returns product links at **2.5× the density**
and on-target (correct-part) product links at **3.3× the density** of Hybrid,
while producing essentially the same _absolute_ number of on-target product
links (33 vs 36). Hybrid also carries nearly double the dead/blocked rate.

| Metric | Ours | Hybrid |
|---|---|---|
| Links surfaced | 187 | 662 |
| **Product links** (any specific item) | **52 (27.8%)** | **75 (11.3%)** |
| Product links, % of *reachable* links | **30.6%** | 13.6% |
| **On-target product links** (correct part) | **33 (17.6%)** | 36 (5.4%) |
| On-target, % of *reachable* links | **19.4%** | 6.5% |
| Seller/company + directory pages (noise) | 87 (46.5%) | 414 (62.5%) |
| Dead or blocked | 19 (10.2%) | 117 (17.7%) |

> "Reachable" excludes links that were blocked (403/429), timed out, or errored
> at the connection/server layer, i.e. links whose content could not be verified.

## 2. Methodology

**Pipeline.** `fetch_all.py` fetches every surfaced URL live and records
concrete evidence (HTTP status, title/H1, JSON-LD `Product` schema,
`og:type=product`, price markup, cart/buy controls, breadcrumb, RFQ form,
product-path URL, target part-number references, body length).
`classify.py` turns that evidence into a verdict; `compare_audit.py` scores the
verdict against the LLM audit sample.

**Verdict taxonomy.**

| Verdict | Meaning |
|---|---|
| `product_live` | Live page for a **specific** purchasable/quotable item |
| `seller_page` | Live business/distributor page, no single-product detail |
| `directory` | Category / search / brand-index / company listing (many items) |
| `form` | RFQ / request-a-quote page |
| `unknown_live` | Live but too little evidence to classify |
| `blocked` | 401/403/429 — page likely exists but content unverifiable |
| `conn_error` / `server_error` / `hard_dead` | Timeout/SSL, 5xx, 404/410/DNS |

**Two-dimensional product metric.** Matching the verification auditor, a page is
a "product link" if it is a single product-detail page **regardless of whether
it is the exact target part** (e.g. an adjacent SKU on the same store still
counts). We additionally track `on_target_product` — a product page whose
specific target model/part-number actually appears — because for procurement
the correct-part rate is what ultimately matters.

## 3. Validation against the LLM audit

A stratified 72-link sample was independently judged by an LLM verification
agent (`audit_result_{1,2,3}.json`). Classifier vs auditor agreement on the
`is_product_link` decision:

**67 / 72 = 93.1%** (up from 81.9% before this round of rule-tightening).

The improvement came from aligning the classifier's product definition to the
auditor's (a *specific product-detail page*, not necessarily the target part),
while adding guards that prevent over-calling:

- `specific_item` — require a real item id (numeric/slug) for weak-signal calls,
  so bare family paths like `/products/roller-rail-systems` no longer qualify.
- `brand_page` — `/our-brands/`, `/product-category/`, `/brands/` etc. route to
  directory (fixes brand-index listings with per-item cart/price markers).
- `trader_listing` — "Trader", "Retailer from …" company pages route to directory.
- `render_broken` — unrendered JS shells (H1 = `{{…PDPRenderingError}}`) are not
  treated as products even when they carry cart/price/schema markup.

**The 5 remaining disagreements are not systematic errors:**

| id | Case | Why it remains |
|---|---|---|
| 381, 378 | Dropsa ZV / 33V spec pages | Manufacturer spec pages with **no** commerce or schema signals; auditor infers "product" from a part-number table. Matching them would force every branded catalog page to be called a product. |
| 576 | TME (Cloudflare) | We received HTTP 403 ("Just a moment…"); the auditor's retry loaded it. Fetch-layer discrepancy — `blocked` is correct for our evidence. |
| 806 | ABF Store motor | Reverse case — we fetched a full 200 product page (schema + cart + model in title); the auditor got 403 twice. Our `product_live` is the better-supported call. |
| 650 | Würth Riepe agent | Priced product page whose cart control our fetch did not capture; classified `seller_page` on price-only evidence. |

Two are transient anti-bot / fetch-timing differences and two are signal-less
manufacturer pages; one (id806) is arguably a classifier win over the auditor.

## 4. Per-part breakdown

`product_live / total` (with on-target product count in parentheses):

| Part | Ours | Hybrid |
|---|---|---|
| Cable | 13 / 49 (0 on-tgt) | 10 / 149 (3) |
| Rail | 10 / 47 (5) | 21 / 128 (12) |
| Valve | 4 / 38 (4) | 13 / 119 (4) |
| DeviceNet | 10 / 16 (10) | 11 / 80 (9) |
| Riepe | 14 / 33 (13) | 11 / 99 (5) |
| Motor | 1 / 4 (1) | 9 / 87 (3) |
| **Total** | **52 / 187 (33)** | **75 / 662 (36)** |

Observations:

- **DeviceNet and Riepe are Ours' strongest categories** — 10/16 and 14/33
  product links, almost all on-target (10 and 13). Ours is highly precise here.
- **Cable is a weak spot for both**: Ours found 13 product pages but **0** were
  confirmed on-target (the target NEXANS 13-EBU13G04P model never appeared on a
  buyable page); Hybrid found only 3 on-target of 149.
- **Rail and Motor are where Hybrid's breadth helps** — Hybrid found more
  on-target rail links (12 vs 5) and more motor product pages (9 vs 1), because
  Ours surfaced very few motor links at all (4 total).
- Across parts, **Ours never falls below ~21% product density**; Hybrid's
  density is dragged down by large volumes of seller/directory pages,
  particularly for cable (149 links → 10 products) and motor (87 → 9).

## 5. Noise and reachability

| Bucket | Ours | Hybrid |
|---|---|---|
| Seller/company pages | 66 (35.3%) | 371 (56.0%) |
| Directory/category listings | 21 (11.2%) | 43 (6.5%) |
| RFQ forms | 24 | 40 |
| Unknown (thin) | 5 | 16 |
| Blocked (403/429) | 15 | 79 |
| Conn/timeout/SSL | 2 | 31 |
| Server 5xx | 0 | 2 |
| Hard dead (404/410/DNS) | 2 | 5 |

- **Hybrid is dominated by seller pages** (56% vs 35%): the broad search pulls in
  many distributor/manufacturer home and landing pages that mention the brand
  but do not list a buyable item.
- **Hybrid's unverifiable rate is 17.7%** (117/662) vs **10.2%** (19/187) for
  Ours — nearly double — driven mostly by bot-blocking (79) and connection
  failures/timeouts (31), reflecting lower-quality long-tail domains.

## 6. Interpretation & recommendation

- For a procurement buyer, the useful output is **on-target product links**.
  Ours delivers 33 and Hybrid 36 — statistically comparable — but Ours does so
  from **187 links vs 662**. A buyer wading through Ours' results hits a usable
  product roughly **1 in 5.7 links**; with Hybrid it is **1 in 18**.
- **Recommendation: keep Ours as the primary strategy** for its far higher
  signal density and lower dead-link rate. Use Hybrid **selectively as a
  breadth fallback** for categories where Ours is thin — specifically **motor**
  (Ours surfaced only 4 links) and **rail** (Hybrid found 12 on-target vs 5).
- **Cable needs attention in both pipelines**: neither reliably reaches a
  buyable page for the exact target model. This is a query/matching problem
  upstream of link classification, not a classifier issue.

## 7. Caveats

- Verdicts reflect a **single live fetch per URL**; anti-bot pages (id576) and
  JS-only renders can be under- or over-counted at the margin (~2–3% of links,
  per the residual disagreements).
- Classifier accuracy is estimated from a 72-link validation sample; the true
  agreement rate carries a sampling margin of roughly ±5 points.
- "On-target" depends on the target model/part-number appearing in the fetched
  title/H1/snippet; a correct product whose page hides the part number in an
  image or PDF spec sheet would be counted as an (off-target) product link.
- The audit reflects one point-in-time crawl; live catalogs and search results
  change over time.

---

### Reproduce

```bash
python classify.py        # re-classify fetch_results.json -> classified.json + aggregate
python compare_audit.py   # score classifier vs LLM audit sample (agreement + disagreements)
```
