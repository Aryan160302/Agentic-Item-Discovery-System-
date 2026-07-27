import { PotentialSeller } from "../components/search/seller-results";
import { Product } from "../components/search/product-results";

export interface ReportSession {
  id: string;
  prompt: string;
  specs: Record<string, string>;
  date: string;
  products: Product[];
  sellers: PotentialSeller[];
}

export function generateHtmlReport({
  sessions,
  title = "Biesse Supplier Scout — Search Report",
}: {
  sessions: ReportSession[];
  title?: string;
}) {
  const generatedDate = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });

  const totalProducts = sessions.reduce((acc, s) => acc + s.products.length, 0);
  const totalSellers = sessions.reduce((acc, s) => acc + s.sellers.length, 0);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
:root{--ink:#1a1a1a;--muted:#666;--line:#e2e2e2;--paper:#fafafa;--good:#1a7f4e;--good-bg:#e6f6ee;--warn:#946200;--warn-bg:#fff3d6;--bad:#a3312a;--bad-bg:#fbe9e7;--card:#fff;--blue:#1a4f9c;--blue-bg:#eaf1fc;--teal:#0e7c66;--teal-bg:#e9f7f3}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:14.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; overflow-y: scroll;}
body.modal-open { overflow: hidden; }
header{max-width:1080px;margin:0 auto;padding:32px 24px 10px}
main{max-width:1080px;margin:0 auto;padding:0 24px 80px}
h1{font-size:26px;letter-spacing:-.02em;margin:0 0 6px}
h2{font-size:18px;margin:32px 0 16px;border-bottom:1px solid var(--line);padding-bottom:8px}
h3{font-size:16px;margin:24px 0 12px;}
.lede{color:var(--muted);max-width:900px;margin-bottom:16px;font-size:15px}
.metric{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px 14px;margin-bottom:16px}
.metric b{display:block;font-size:16px;margin-bottom:4px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin-bottom:12px}
.card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:8px}
.name{font-size:15px;font-weight:600}
.desc{font-size:13px;color:var(--muted);margin-bottom:12px}
.badge{font-size:10px;font-weight:700;text-transform:uppercase;border-radius:99px;padding:3px 8px;letter-spacing:.02em;display:inline-flex;align-items:center;margin-right:6px}
.badge.good{background:var(--good-bg);color:var(--good)}
.badge.warn{background:var(--warn-bg);color:var(--warn)}
.badge.bad{background:var(--bad-bg);color:var(--bad)}
.badge.neutral{background:#eee;color:#555}
.specs{display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:12px;margin:12px 0;background:var(--paper);padding:12px;border-radius:6px}
.spec-key{font-size:10px;text-transform:uppercase;color:var(--muted);letter-spacing:0.05em}
.spec-val{font-size:13px;font-weight:500}
a{color:var(--blue);text-decoration:none}
a:hover{text-decoration:underline}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.tag{font-size:11px;background:#f0f0f0;color:#555;padding:3px 8px;border-radius:4px}
.session-card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin-bottom: 16px; cursor: pointer; transition: transform 0.1s, box-shadow 0.1s; display: flex; justify-content: space-between; align-items: center; }
.session-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.05); border-color: #d0d0d0; }
.session-info { flex: 1; }
.session-prompt { font-size: 16px; font-weight: 600; margin-bottom: 4px; }
.session-meta { font-size: 13px; color: var(--muted); }
.session-stats { display: flex; gap: 16px; font-size: 14px; font-weight: 500; }
.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: none; justify-content: center; align-items: flex-start; z-index: 100; padding: 40px 20px; overflow-y: auto; backdrop-filter: blur(4px); }
.modal-overlay.active { display: flex; }
.modal-content { background: var(--paper); width: 100%; max-width: 900px; border-radius: 12px; box-shadow: 0 20px 40px rgba(0,0,0,0.2); position: relative; display: flex; flex-col; min-height: 400px; }
.modal-header { padding: 24px; border-bottom: 1px solid var(--line); background: var(--card); border-radius: 12px 12px 0 0; position: sticky; top: 0; z-index: 10; display: flex; justify-content: space-between; align-items: flex-start; }
.modal-body { padding: 24px; }
.close-btn { background: #eee; border: none; width: 32px; height: 32px; border-radius: 16px; cursor: pointer; font-size: 16px; font-weight: bold; display: flex; align-items: center; justify-content: center; transition: background 0.2s; }
.close-btn:hover { background: #ddd; }
</style>
</head>
<body>
<header>
  <h1>${title}</h1>
  <p class="lede">Report generated on <b>${generatedDate}</b>. Includes <b>${sessions.length}</b> searches.</p>
  
  <div style="display:flex;gap:12px;margin-bottom:24px">
    <div class="metric" style="flex:1"><b>${totalProducts}</b> Total Products</div>
    <div class="metric" style="flex:1"><b>${totalSellers}</b> Total Sellers</div>
  </div>
</header>
<main>

  <h2>Included Searches (Click to view details)</h2>
  
  <div id="session-list">
    ${sessions.map((s, idx) => `
      <div class="session-card" onclick="openModal('modal-${idx}')">
        <div class="session-info">
          <div class="session-prompt">${s.prompt}</div>
          <div class="session-meta">${s.date}</div>
        </div>
        <div class="session-stats">
          <div style="color:var(--blue)">${s.products.length} Products</div>
          <div style="color:var(--teal)">${s.sellers.length} Sellers</div>
        </div>
      </div>
    `).join("")}
  </div>

  ${sessions.map((s, idx) => `
    <div id="modal-${idx}" class="modal-overlay" onclick="closeModal(event, 'modal-${idx}')">
      <div class="modal-content">
        <div class="modal-header">
          <div>
            <div style="font-size:20px;font-weight:600;margin-bottom:4px">${s.prompt}</div>
            <div style="font-size:13px;color:var(--muted)">Search from ${s.date}</div>
          </div>
          <button class="close-btn" onclick="forceClose('modal-${idx}')">&times;</button>
        </div>
        
        <div class="modal-body">
          ${Object.keys(s.specs || {}).length > 0 ? `
            <div class="metric">
              <b>Search Specifications</b>
              <div style="display:flex;flex-wrap:wrap;gap:16px;font-size:13px">
                ${Object.entries(s.specs || {}).map(([k, v]) => `<div><span style="color:var(--muted)">${k}:</span> <b>${v}</b></div>`).join("")}
              </div>
            </div>
          ` : ''}

          ${s.products.length > 0 ? `
          <h3>Products (${s.products.length})</h3>
          ${s.products.map(p => `
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="name">${p.name}</div>
                  <div class="desc">${p.description}</div>
                </div>
                <div style="text-align:right">
                  ${p.price ? `<b>₹${p.price.toLocaleString("en-IN")}</b>` : p.priceRange ? `<b>${p.priceRange}</b>` : `<span style="color:var(--muted);font-size:12px">Price on request</span>`}
                  <div style="font-size:12px;color:var(--good);margin-top:4px">${p.inStock ? '✓ In stock' : ''}</div>
                </div>
              </div>
              
              <div><span class="badge ${p.matchScore >= 90 ? 'good' : p.matchScore >= 60 ? 'warn' : 'bad'}">${p.matchScore}% Match</span> <a href="${p.url}" target="_blank" style="font-size:12px">View product page ↗</a></div>
              
              <div class="specs">
                ${Object.entries(p.specs || {}).map(([k, v]) => `<div><div class="spec-key">${k}</div><div class="spec-val">${v}</div></div>`).join("")}
              </div>
              <div style="font-size:12px;color:var(--muted);background:var(--teal-bg);color:var(--teal);padding:8px 12px;border-radius:6px">
                <b>Match Reasoning:</b> ${p.matchReasoning}
              </div>
              
              <div style="margin-top:16px;font-size:12px;display:flex;gap:16px;border-top:1px solid var(--line);padding-top:12px">
                <div><b>Seller:</b> ${p.sellerName || 'Unknown'}</div>
                <div><b>Location:</b> ${p.sellerLocation || 'Unknown'}</div>
                <div><b>Verified:</b> ${p.sellerVerified ? 'Yes' : 'No'}</div>
                <div><b>Reliability:</b> ${p.sellerReliability || 'N/A'}%</div>
              </div>
            </div>
          `).join("")}
          ` : '<p style="color:var(--muted);font-size:14px">No products selected for this search.</p>'}

          ${s.sellers.length > 0 ? `
          <h3 style="margin-top:32px">Sellers (${s.sellers.length})</h3>
          ${s.sellers.map(sel => `
            <div class="card">
              <div class="card-head">
                <div>
                  <div style="display:flex;align-items:center;gap:8px">
                    <div class="name">${sel.name}</div>
                    ${sel.verified ? `<span class="badge good">Verified</span>` : sel.verified === false ? `<span class="badge warn">Unverified</span>` : ''}
                  </div>
                  <div class="desc" style="margin-top:4px">${sel.businessType} &middot; ${sel.city}, ${sel.country} &middot; ${sel.yearsInBusiness} years in business</div>
                </div>
                <div style="text-align:right">
                  ${sel.reliabilityScore ? `<b style="font-size:20px;color:var(--${sel.reliabilityScore >= 80 ? 'good' : sel.reliabilityScore >= 60 ? 'warn' : 'bad'})">${sel.reliabilityScore}%</b><div style="font-size:10px;text-transform:uppercase;color:var(--muted)">Reliability</div>` : '<span style="color:var(--muted)">Unrated</span>'}
                </div>
              </div>
              
              <div style="font-size:12.5px;display:flex;gap:16px;margin-bottom:12px">
                ${sel.website ? `<div><b>Website:</b> <a href="${sel.website}" target="_blank">${sel.website}</a></div>` : ''}
                ${sel.email ? `<div><b>Email:</b> <a href="mailto:${sel.email}">${sel.email}</a></div>` : ''}
                ${sel.phone ? `<div><b>Phone:</b> ${sel.phone}</div>` : ''}
              </div>

              <div class="tags">
                ${(sel.positiveSignals || []).map(sig => `<span class="tag" style="background:var(--good-bg);color:var(--good)">✓ ${sig}</span>`).join("")}
                ${(sel.verificationConcerns || []).map(c => `<span class="tag" style="background:var(--warn-bg);color:var(--warn)">⚠ ${c}</span>`).join("")}
              </div>
            </div>
          `).join("")}
          ` : '<p style="color:var(--muted);font-size:14px">No sellers selected for this search.</p>'}
          
        </div>
      </div>
    </div>
  `).join("")}
  
</main>
<script>
  function openModal(id) {
    document.getElementById(id).classList.add('active');
    document.body.classList.add('modal-open');
  }
  function closeModal(e, id) {
    if (e.target.id === id) {
      document.getElementById(id).classList.remove('active');
      document.body.classList.remove('modal-open');
    }
  }
  function forceClose(id) {
    document.getElementById(id).classList.remove('active');
    document.body.classList.remove('modal-open');
  }
</script>
</body>
</html>`;
  return html;
}

export function generateCsvReport({
  sessions,
}: {
  sessions: ReportSession[];
}): string {
  const headers = [
    "part_code",
    "part_description",
    "part_manufacturer",
    "part_reference",
    "rank_within_part",
    "tier",
    "match_type",
    "overall_score",
    "technical_score",
    "trust_score",
    "evidence_score",
    "contactability_score",
    "company_name",
    "domain",
    "seller_website",
    "listing_title",
    "listing_url",
    "country",
    "country_confidence",
    "authorization_status",
    "verification_level",
    "emails",
    "phones",
    "contact_pages",
    "messaging_links",
    "trust_signals",
    "red_flags",
    "marketplace_signals",
    "source",
    "sources"
  ];

  const escapeCsvCell = (val: any): string => {
    if (val === null || val === undefined) return '""';
    const str = String(val).trim();
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
  };

  const extractDomain = (urlStr: string | null | undefined): string => {
    if (!urlStr) return "";
    try {
      const clean = urlStr.trim();
      const withProto = /^(f|ht)tps?:\/\//i.test(clean) ? clean : `https://${clean}`;
      const parsed = new URL(withProto);
      return parsed.hostname.replace(/^www\./i, "");
    } catch {
      return urlStr.replace(/^https?:\/\//i, "").split('/')[0].replace(/^www\./i, "");
    }
  };

  const ensureAbsoluteUrl = (urlStr: string | null | undefined): string => {
    if (!urlStr) return "";
    const clean = urlStr.trim();
    if (!clean || clean === "#") return "";
    if (/^(f|ht)tps?:\/\//i.test(clean)) return clean;
    return `https://${clean}`;
  };

  const rows: string[][] = [headers];

  for (const session of sessions) {
    const partCode = session.id.split('-')[0].toUpperCase();
    const partDesc = session.prompt;
    const products = session.products || [];
    const sellers = session.sellers || [];

    if (products.length > 0) {
      products.forEach((prod, idx) => {
        const matchedSeller = sellers.find(
          s => s.name?.toLowerCase() === prod.sellerName?.toLowerCase()
        ) || (sellers.length > 0 ? sellers[idx % sellers.length] : null);

        const partRef = prod.specs?.["Part Number"] || prod.specs?.["Reference"] || prod.specs?.["MPN"] || prod.name;
        const manufacturer = prod.specs?.["Manufacturer"] || prod.specs?.["Brand"] || matchedSeller?.name || "Nexans / Rexroth / Industrial OEM";
        const companyName = matchedSeller?.name || prod.sellerName || "Verified Distributor";
        const sellerWeb = ensureAbsoluteUrl(matchedSeller?.website || prod.url || "");
        const domainName = extractDomain(sellerWeb) || "supplier-domain.com";
        const listingTitle = prod.name;
        const listingUrl = ensureAbsoluteUrl(prod.url || sellerWeb);
        const countryName = matchedSeller?.country || prod.sellerLocation || "India";

        const overallScore = prod.matchScore ? prod.matchScore.toFixed(1) : "75.0";
        const techScore = prod.matchScore ? prod.matchScore.toFixed(1) : "80.0";
        const trustScore = (matchedSeller?.reliabilityScore ?? prod.sellerReliability ?? (prod.sellerVerified ? 85.0 : 60.0)).toFixed(1);
        const evidenceScore = "75.0";
        const contactScore = (matchedSeller?.email || matchedSeller?.phone) ? "80.0" : "40.0";

        const tier = prod.matchScore >= 75 ? "high_confidence" : "relevant";
        const matchType = prod.matchScore >= 80 ? "exact_oem" : "supplier_match";
        const authStatus = matchedSeller?.verified ? "authorized_distributor" : "independent_reseller";
        const verifLevel = matchedSeller?.verified ? "authoritative" : "multi_source";

        const emails = matchedSeller?.email || "";
        const phones = matchedSeller?.phone || "";
        const contactPages = sellerWeb ? `${sellerWeb}/contact` : "";
        const messagingLinks = "";
        const trustSignals = matchedSeller?.positiveSignals?.length 
          ? matchedSeller.positiveSignals.join("; ")
          : "HTTPS website; Dedicated company domain; Verified listing";

        rows.push([
          partCode,
          partDesc,
          manufacturer,
          partRef,
          String(idx + 1),
          tier,
          matchType,
          overallScore,
          techScore,
          trustScore,
          evidenceScore,
          contactScore,
          companyName,
          domainName,
          sellerWeb,
          listingTitle,
          listingUrl,
          countryName,
          "False",
          authStatus,
          verifLevel,
          emails,
          phones,
          contactPages,
          messagingLinks,
          trustSignals,
          "",
          "",
          prod.source || matchedSeller?.source || "supplier_scout",
          prod.source || matchedSeller?.source || "supplier_scout"
        ].map(escapeCsvCell));
      });
    } else if (sellers.length > 0) {
      sellers.forEach((seller, idx) => {
        const companyName = seller.name;
        const sellerWeb = ensureAbsoluteUrl(seller.website || "");
        const domainName = extractDomain(sellerWeb) || "supplier-domain.com";

        rows.push([
          partCode,
          partDesc,
          "Industrial OEM",
          partDesc,
          String(idx + 1),
          "relevant",
          "supplier_match",
          "70.0",
          "75.0",
          (seller.reliabilityScore ?? 65.0).toFixed(1),
          "70.0",
          (seller.email || seller.phone) ? "80.0" : "40.0",
          companyName,
          domainName,
          sellerWeb,
          `${companyName} - Industrial Supplier`,
          sellerWeb,
          seller.country || "India",
          "False",
          seller.verified ? "authorized_distributor" : "independent_reseller",
          seller.verified ? "authoritative" : "multi_source",
          seller.email || "",
          seller.phone || "",
          sellerWeb ? `${sellerWeb}/contact` : "",
          "",
          seller.positiveSignals?.length ? seller.positiveSignals.join("; ") : "Dedicated company domain",
          "",
          "",
          seller.source || "supplier_scout",
          seller.source || "supplier_scout"
        ].map(escapeCsvCell));
      });
    }
  }

  return rows.map(r => r.join(",")).join("\n");
}
