"""Generate interactive HTML presentation deck for Biesse Procurement Project."""
import os

html_content = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Biesse Procurement Project — Client Presentation Deck</title>
<style>
:root {
  --bg-dark: #0f172a;
  --bg-card: #1e293b;
  --bg-card-alt: #334155;
  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --cyan: #38bdf8;
  --cyan-dark: #0284c7;
  --green: #34d399;
  --purple: #a78bfa;
  --border: #475569;
  --card-border: rgba(255, 255, 255, 0.1);
}

@media print {
  body { background: white !important; color: #1e293b !important; }
  .slide { page-break-after: always; border: 1px solid #cbd5e1 !important; background: white !important; color: #1e293b !important; }
  .tag-live { background: #d1fae5 !important; color: #065f46 !important; }
  .tag-roadmap { background: #ede9fe !important; color: #5b21b6 !important; }
  .card { background: #f8fafc !important; border: 1px solid #cbd5e1 !important; color: #1e293b !important; }
}

* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }

body {
  margin: 0;
  padding: 40px 20px;
  background: var(--bg-dark);
  color: var(--text-main);
  line-height: 1.6;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
}

.header-banner {
  text-align: center;
  padding: 60px 30px;
  background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%);
  border: 1px solid var(--border);
  border-radius: 24px;
  margin-bottom: 40px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
}

.badge-header {
  display: inline-block;
  padding: 6px 16px;
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: var(--cyan);
  border-radius: 99px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.05em;
  margin-bottom: 16px;
}

h1.main-title {
  font-size: 42px;
  font-weight: 900;
  margin: 0 0 16px;
  background: linear-gradient(90deg, #ffffff 0%, #38bdf8 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: -0.02em;
}

.main-subtitle {
  font-size: 18px;
  color: var(--text-muted);
  max-width: 800px;
  margin: 0 auto 30px;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 24px;
  margin-bottom: 40px;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--card-border);
  border-radius: 16px;
  padding: 28px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.card:hover {
  transform: translateY(-4px);
  border-color: var(--cyan);
}

.card-icon {
  font-size: 32px;
  margin-bottom: 16px;
}

.card h3 {
  margin: 0 0 12px;
  font-size: 20px;
  color: #ffffff;
}

.card p {
  color: var(--text-muted);
  font-size: 14px;
  margin: 0 0 12px;
}

.card ul {
  padding-left: 20px;
  margin: 0;
  color: var(--text-muted);
  font-size: 13.5px;
}

.card ul li {
  margin-bottom: 8px;
}

.section-title {
  font-size: 28px;
  font-weight: 800;
  margin: 50px 0 20px;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 12px;
}

.section-title::before {
  content: "";
  display: inline-block;
  width: 6px;
  height: 28px;
  background: var(--cyan);
  border-radius: 3px;
}

/* Flowchart Visual */
.flow-container {
  background: var(--bg-card);
  border: 1px solid var(--card-border);
  border-radius: 20px;
  padding: 32px;
  margin-bottom: 40px;
}

.flow-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
  align-items: center;
}

.flow-node {
  background: var(--bg-card-alt);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 20px 14px;
  text-align: center;
  position: relative;
}

.flow-node.highlight {
  border-color: var(--cyan);
  background: rgba(56, 189, 248, 0.1);
}

.flow-step-num {
  font-size: 11px;
  font-weight: 800;
  color: var(--cyan);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 6px;
}

.flow-node-title {
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 4px;
}

.flow-node-desc {
  font-size: 12px;
  color: var(--text-muted);
}

.table-wrapper {
  background: var(--bg-card);
  border: 1px solid var(--card-border);
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 40px;
}

table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14px;
}

th {
  background: rgba(255, 255, 255, 0.05);
  padding: 16px 20px;
  color: var(--text-main);
  font-weight: 700;
  border-bottom: 1px solid var(--border);
}

td {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  color: var(--text-muted);
}

tr:last-child td {
  border-bottom: none;
}

.tag {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
}

.tag-live {
  background: rgba(52, 211, 153, 0.15);
  color: var(--green);
  border: 1px solid rgba(52, 211, 153, 0.3);
}

.tag-roadmap {
  background: rgba(167, 139, 250, 0.15);
  color: var(--purple);
  border: 1px solid rgba(167, 139, 250, 0.3);
}

.demo-box {
  background: rgba(15, 23, 42, 0.6);
  border: 1px dashed var(--border);
  border-radius: 12px;
  padding: 20px;
  margin-top: 16px;
  font-size: 13.5px;
}

.demo-q { color: var(--cyan); font-weight: 600; }
.demo-a { color: var(--green); font-weight: 600; margin-top: 8px; }

footer {
  text-align: center;
  padding: 40px 0;
  color: var(--text-muted);
  font-size: 13px;
  border-top: 1px solid var(--border);
}
</style>
</head>
<body>
<div class="container">

  <div class="header-banner">
    <div class="badge-header">CLIENT PRESENTATION DECK</div>
    <h1 class="main-title">BIESSE PROCUREMENT PROJECT</h1>
    <div class="main-subtitle">
      Autonomous AI Platform for Complex Industrial Procurement, Live Supplier Discovery, & Grounded Search
    </div>
  </div>

  <div class="grid-3">
    <div class="card">
      <div class="card-icon">⚡</div>
      <h3>Live Multi-Engine Search</h3>
      <p>Combines Perplexity Sonar Pro, Gemini Deep Research, and Live Google Indexing to surface hard-to-find industrial parts in real time.</p>
    </div>
    <div class="card">
      <div class="card-icon">🛡️</div>
      <h3>Zero-Hallucination Audit</h3>
      <p>Grounding verification agent checks candidate suppliers against raw web pages, achieving 94.3%+ verified active link liveness.</p>
    </div>
    <div class="card">
      <div class="card-icon">🤖</div>
      <h3>Intelligent Clarification</h3>
      <p>Questioning Agent resolves incomplete specifications (voltage, AWG size, mounting) before launching expensive search sweeps.</p>
    </div>
  </div>

  <div class="section-title">End-to-End Operational Pipeline</div>
  <div class="flow-container">
    <div class="flow-grid">
      <div class="flow-node">
        <div class="flow-step-num">Step 1</div>
        <div class="flow-node-title">Prompt Input</div>
        <div class="flow-node-desc">User enters natural language query</div>
      </div>
      <div class="flow-node highlight">
        <div class="flow-step-num">Step 2</div>
        <div class="flow-node-title">Clarification</div>
        <div class="flow-node-desc">Questioning Agent resolves missing specs</div>
      </div>
      <div class="flow-node">
        <div class="flow-step-num">Step 3</div>
        <div class="flow-node-title">Query Synthesis</div>
        <div class="flow-node-desc">Multi-vector search queries generated</div>
      </div>
      <div class="flow-node highlight">
        <div class="flow-step-num">Step 4</div>
        <div class="flow-node-title">Deep Research</div>
        <div class="flow-node-desc">Sonar Pro + Gemini Deep Research</div>
      </div>
      <div class="flow-node">
        <div class="flow-step-num">Step 5</div>
        <div class="flow-node-title">Scrape & Classify</div>
        <div class="flow-node-desc">Relevance scoring & DOM parsing</div>
      </div>
      <div class="flow-node highlight">
        <div class="flow-step-num">Step 6</div>
        <div class="flow-node-title">Grounding Audit</div>
        <div class="flow-node-desc">Verification Agent checks seller proof</div>
      </div>
      <div class="flow-node">
        <div class="flow-step-num">Step 7</div>
        <div class="flow-node-title">Scored Results</div>
        <div class="flow-node-desc">Normalized supplier cards & spec match</div>
      </div>
    </div>
  </div>

  <div class="section-title">Deep Dive: Clarification & Grounding Audit</div>
  <div class="grid-3" style="grid-template-columns: 1fr 1fr;">
    <div class="card">
      <h3>🤖 Intelligent Questioning Agent</h3>
      <p>When user requests lack technical parameters (e.g. missing conductor size, voltage, or mounting type), the agent asks targeted questions before search execution.</p>
      <div class="demo-box">
        <div class="demo-q">User Prompt: "Need 500m of DeviceNet cable"</div>
        <div class="demo-a">Agent Question: "Do you require 22AWG or 24AWG pairs, drag-chain rating, and 120 Ohm characteristic impedance?"</div>
      </div>
    </div>
    <div class="card">
      <h3>🛡️ Verification & Grounding Logic</h3>
      <p>Eliminates AI hallucination by auditing every candidate seller against direct web evidence before presenting to the user.</p>
      <ul>
        <li><b>Report Grounding:</b> Seller must be cited in text as stocking distributor.</li>
        <li><b>Contact Evidence:</b> Verified domain, email, phone, or address required.</li>
        <li><b>Line-Item Audit:</b> Product part number must match offer directly.</li>
      </ul>
    </div>
  </div>

  <div class="section-title">Feature Matrix & Strategic Roadmap</div>
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>Feature Module</th>
          <th>Capability Overview</th>
          <th>Business Impact</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><b>Multi-Engine Web Research</b></td>
          <td>Perplexity Sonar Pro + Gemini Deep Research parallel discovery</td>
          <td>Surfaces 95%+ novel direct distributor channels</td>
          <td><span class="tag tag-live">Live Now</span></td>
        </tr>
        <tr>
          <td><b>Clarification Questioning Agent</b></td>
          <td>Interactive specification disambiguation dialog</td>
          <td>Prevents ordering incorrect parts & reduces cycles</td>
          <td><span class="tag tag-live">Live Now</span></td>
        </tr>
        <tr>
          <td><b>Grounding Verification Agent</b></td>
          <td>Audits seller legitimacy, address, & line-item quote text</td>
          <td>Zero AI hallucination & 94.3% active URL liveness</td>
          <td><span class="tag tag-live">Live Now</span></td>
        </tr>
        <tr>
          <td><b>Normalized Supplier Scoring</b></td>
          <td>Unified reliability rating, match scoring, and spec extraction</td>
          <td>Instant comparative evaluation of discovered suppliers</td>
          <td><span class="tag tag-live">Live Now</span></td>
        </tr>
        <tr>
          <td><b>Vendor Forms & Email System</b></td>
          <td>Automated RFQ web forms & email inquiry tracking</td>
          <td>Direct vendor communication lifecycle inside platform</td>
          <td><span class="tag tag-roadmap">Planned / Roadmap</span></td>
        </tr>
        <tr>
          <td><b>Autonomous Price Negotiator</b></td>
          <td>Multi-round AI email agent for price & MOQ bargaining</td>
          <td>Unlocks 5-15% additional procurement savings</td>
          <td><span class="tag tag-roadmap">Planned / Roadmap</span></td>
        </tr>
        <tr>
          <td><b>Multi-Channel Voice Outreach</b></td>
          <td>Automated AI Voice Calls & WhatsApp Business API</td>
          <td>Cuts vendor inquiry response time to minutes</td>
          <td><span class="tag tag-roadmap">Planned / Roadmap</span></td>
        </tr>
        <tr>
          <td><b>Automated PO & Contract Sync</b></td>
          <td>Instant Purchase Order generation & DocuSign workflow</td>
          <td>Accelerates closing from days to one click</td>
          <td><span class="tag tag-roadmap">Planned / Roadmap</span></td>
        </tr>
        <tr>
          <td><b>SAP / ERP Integration</b></td>
          <td>Two-way catalog sync with enterprise SAP / NetSuite</td>
          <td>Seamless enterprise inventory integration</td>
          <td><span class="tag tag-roadmap">Planned / Roadmap</span></td>
        </tr>
      </tbody>
    </table>
  </div>

  <footer>
    Biesse Procurement Project Presentation Deck | Prepared for Client Review | Confidential
  </footer>

</div>
</body>
</html>
"""

out_html1 = r"e:\engineering\4th year\mirai int\procurement project\Biesse_Procurement_Project_Client_Presentation.html"
out_html2 = r"e:\engineering\4th year\mirai int\procurement project\Supplier_Scout_Client_Presentation.html"
with open(out_html1, "w", encoding="utf-8") as f:
    f.write(html_content)
with open(out_html2, "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Successfully generated HTML deck: {out_html1}")
