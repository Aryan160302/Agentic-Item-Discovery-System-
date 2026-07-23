# Agent & Model Audit — OpenRouter Replacement + Full Cost Analysis

> **Exchange Rate used:** $1 USD = ₹96.4 (July 17, 2026)
> **Pricing verified against live sources on:** July 17, 2026
> **Sources:** OpenRouter model pages (direct HTML), Tavily live pricing page, Anthropic docs, Google AI pricing, Decodo docs, Browserbase docs

---

## Part 1: Agent Inventory & OpenRouter Feasibility

| Agent | Current Model | Purpose | OpenRouter Replaceable? | Recommended OpenRouter Model |
|---|---|---|---|---|
| **clarification_agent** | `gemini-2.5-flash` | Checks if the user's request needs more info; generates MCQ follow-up questions | ✅ Yes | `google/gemini-2.5-flash` or `anthropic/claude-haiku-4.5` |
| **requirement_agent** | `gemini-2.5-flash` | Extracts structured specs (part number, dimensions, material, standards) from the prompt | ✅ Yes | `google/gemini-2.5-flash` or `anthropic/claude-haiku-4.5` |
| **query_generator_agent** | `gemini-2.5-flash` | Generates 5 diverse search query variants (local, cheapest, alternative, exact spec, B2B portal) | ✅ Yes | `google/gemini-2.5-flash` or `anthropic/claude-haiku-4.5` |
| **classifier_agent** | `gemini-2.5-flash` | Classifies each search result as: direct product / potential seller / RFQ form / unknown. Called 20× per search | ✅ Yes | `google/gemini-2.5-flash` or `anthropic/claude-haiku-4.5` |
| **email_agent** | `gemini-2.5-flash` | Drafts professional procurement inquiry emails to sellers with contact details | ✅ Yes | `google/gemini-2.5-flash` or `anthropic/claude-haiku-4.5` |
| **scraper_agent** | `gemini-2.5-pro` | Reads scraped page HTML and extracts product name, price, stock, seller info, match score. Called ~12× per search | ✅ Yes | `google/gemini-2.5-pro` or `anthropic/claude-sonnet-5` |
| **form_agent** | `gemini-2.5-pro` | Analyzes RFQ/inquiry web forms and fills in field values from the procurement specs | ✅ Yes | `google/gemini-2.5-pro` or `anthropic/claude-sonnet-5` |
| **verification_agent** | `gemini-2.5-pro` | Cross-checks the Deep Research report to verify extracted sellers are real (hallucination guard) | ✅ Yes | `google/gemini-2.5-pro` or `anthropic/claude-sonnet-5` |
| **deep_research_extractor_agent** | `gemini-2.5-pro` | Reads the long Deep Research report and pulls out structured product listings and seller rows | ✅ Yes | `google/gemini-2.5-pro` or `anthropic/claude-sonnet-5` |
| **Gemini Deep Research** | `google-genai` Interactions API | Runs a multi-minute autonomous research job with built-in Google Search; returns a cited, synthesised report | ❌ No | Proprietary Google-only API. Needs a separate Gemini key, or replace with `perplexity/sonar-deep-research`. |
| **Anthropic SDK** | `anthropic` package | — | ✅ Remove | Never used anywhere in the codebase. Dead dependency. |

---

## Part 2: Token Usage Estimate — "sliding block 1651-223-20 ref.*bosch-rexroth*"

> Realistic pipeline run: specs → queries → classify 20 results → scrape 12 → 3 emails → 1 form → deep research extract + verify.
> Thinking tokens are billed at the **output token rate** on all Gemini 2.5 and Claude 4+ models. Llama 3.3 70B does **not** have thinking — thinking cost is $0 for Low Tier.

### How Thinking Was Estimated Per Agent

Each agent's thinking depth was assessed from its actual system prompt complexity, output schema size, and reasoning requirement:

| Agent | Prompt Nature | Thinking Demand | Rationale |
|---|---|---|---|
| **clarification_agent** | Short: ~130 tokens. Checks 7 criteria, outputs 1-3 MCQs | **Low** | Binary decision + templated MCQ — minimal chain-of-thought needed |
| **requirement_agent** | Short: ~60 tokens. Strict structured extraction, `null` over guessing | **Low** | Direct slot-filling from prompt; schema-constrained. Little ambiguity |
| **query_generator_agent** | Medium: ~130 tokens. Generates 5 typed query variants with rationale | **Low-Med** | Formulaic pattern fills (5 templates), but needs to reason on part name/specs |
| **classifier_agent** | Short: ~90 tokens. 4-category classification + 0.0–1.0 confidence | **Low** | Simple pattern match from URL+title+snippet → category. Very high-volume (×20) |
| **email_agent** | Short: ~80 tokens. Professional email with 5 specific requirements | **Low** | Template-like generation; only creativity is phrasing — not reasoning-heavy |
| **scraper_agent** | Longer: ~200 tokens. Extracts 15+ structured fields from raw HTML, scores match | **Medium-High** | Must parse messy DOM, handle null vs infer, calculate a justified match_score, write reasoning sentence. Called ×12 |
| **form_agent** | Short: ~50 tokens. Maps procurement specs → form fields intelligently | **Medium** | Field-mapping logic requires understanding form semantics, short but non-trivial |
| **deep_research_extractor_agent** | Long: ~230 tokens. Reads a 20k+ char cited research report, extracts all products+sellers | **High** | Must traverse a long narrative report, find all offers, verify citations are real, compute match_score for each — serious read comprehension |
| **verification_agent** | Very Long: ~380 tokens. Hallucination guard — judges every seller against report evidence | **Very High** | Must read full report twice: once for context, once for each seller. Four-criteria verdict, explicit red-flag detection. Highest reasoning demand in pipeline |

---

### Fast-Model Agents — Tokens with Thinking

> Gemini 2.5 Flash uses **budget_tokens** for thinking (default ~0–1024 for simple tasks, configurable). Flash thinking tokens are counted as output.

| Agent | Calls | Input/Call | Non-thinking Output/Call | **Thinking/Call** | Total Input | Total Regular Out | **Total Thinking** |
|---|---|---|---|---|---|---|---|
| clarification_agent | 1 | ~320 | ~150 | **~100** | 320 | 150 | 100 |
| requirement_agent | 1 | ~220 | ~200 | **~80** | 220 | 200 | 80 |
| query_generator_agent | 1 | ~380 | ~400 | **~200** | 380 | 400 | 200 |
| classifier_agent | 20 | ~210 | ~100 | **~60** | 4,200 | 2,000 | 1,200 |
| email_agent | 3 | ~360 | ~450 | **~80** | 1,080 | 1,350 | 240 |
| **Fast Total** | | | | | **~6,200** | **~4,100** | **~1,820** |

**Fast effective output (regular + thinking): ~5,920 tokens**

---

### Complex-Model Agents — Tokens with Thinking

> Gemini 2.5 Pro and Claude Sonnet/Opus have richer thinking modes. Complex agents have substantial thinking budgets because they handle long contexts and multi-step reasoning.

| Agent | Calls | Input/Call | Non-thinking Output/Call | **Thinking/Call** | Total Input | Total Regular Out | **Total Thinking** |
|---|---|---|---|---|---|---|---|
| scraper_agent | 12 | ~4,600 | ~300 | **~500** | 55,200 | 3,600 | 6,000 |
| form_agent | 1 | ~520 | ~200 | **~350** | 520 | 200 | 350 |
| deep_research_extractor_agent | 1 | ~8,200 | ~600 | **~1,500** | 8,200 | 600 | 1,500 |
| verification_agent | 1 | ~5,700 | ~400 | **~2,000** | 5,700 | 400 | 2,000 |
| **Complex Total** | | | | | **~69,620** | **~4,800** | **~9,850** |

**Complex effective output (regular + thinking): ~14,650 tokens**

---

### Grand Totals (with thinking)

| Category | Input Tokens | Regular Output | Thinking Tokens | **Effective Billed Output** |
|---|---|---|---|---|
| Fast agents | ~6,200 | ~4,100 | ~1,820 | **~5,920** |
| Complex agents | ~69,620 | ~4,800 | ~9,850 | **~14,650** |
| **Grand Total** | **~75,820** | **~8,900** | **~11,670** | **~20,570** |

> [!IMPORTANT]
> **Thinking tokens are billed as output tokens.** Without thinking, total billed output would be ~8,900. With thinking enabled, effective billed output rises to **~20,570 — a 2.3× increase on output costs**. The impact is largest on complex agents (Pro/Sonnet) where thinking is deepest.

---

## Part 3: Scraper Stack & Costs

The pipeline tries scrapers in a fallback chain per URL:

| Adapter | Type | Cost | When Used |
|---|---|---|---|
| **Crawl4AI** | Open-source, self-hosted | 🆓 Free (server compute only) | First attempt on every URL |
| **Decodo** | Residential proxy scraper (bandwidth-based) | ~$4.00/GB PAYG (~$0.002–$0.008 per scraped page) | Fallback if Crawl4AI returns <500 chars |
| **Browserbase** | Managed browser automation | ~$0.002/min (1-min minimum) → ~$0.002/session | Only for `form_fill` URLs — not in scrape chain |
| **ComputerUse (Claude)** | Agentic browser via Anthropic | Charged per token on top of session cost | Last resort — only fires if <3 good products found |

### Per-search scraping cost estimate
- **12 URLs scraped** for products/sellers
- Crawl4AI succeeds on ~70% → 8–9 free
- Decodo handles remaining ~3–4 → **~$0.015**
- Browserbase for ~1 form → **~$0.002**
- ComputerUse rarely fires on fresh Bosch Rexroth queries → **~$0.00 (not counted)**

**Scraping cost per search: ~$0.017 (~₹1.6)**

---

## Part 4: Search API Costs

The pipeline fans out **5 queries × 2 providers = 10 API calls** to Serper and Tavily.

| Provider | Calls/Search | Plan Used | Cost/Query | Total Cost |
|---|---|---|---|---|
| **Serper** | 5 | Starter ($50 / 50k queries = $0.001/q) | $0.001 | $0.005 |
| **Tavily** | 5 | Pay-as-you-go ($0.008/credit, basic search = 1 credit) | $0.008 | $0.040 |
| **Total** | 10 | | | **~$0.045 (~₹4.3)** |

> [!NOTE]
> Serper may currently be on the free tier (2,500 free queries). Once exhausted, cost moves to Starter tier. Tavily's free tier gives 1,000 credits/month — enough for ~200 searches before pay-as-you-go kicks in.

---

## Part 5: Pricing Reference Table (July 2026)

| Scenario | Fast Model | Complex Model | Fast In $/1M | Fast Out $/1M | Complex In $/1M | Complex Out $/1M |
|---|---|---|---|---|---|---|
| ⚡ Current | `gemini-2.5-flash` (Google) | `gemini-2.5-pro` (Google) | $0.30 | $2.50 | $1.25 | $10.00 |
| 🅰️ Haiku + Sonnet 5 | `claude-haiku-4.5` | `claude-sonnet-5` | $1.00 | $5.00 | $2.00* | $10.00* |
| 🅱️ Flash-Lite + Gemini Pro | `gemini-3.1-flash-lite` | `gemini-2.5-pro` | $0.25 | $1.50 | $1.25 | $10.00 |
| 🅲 Flash + Sonnet 5 | `gemini-2.5-flash` | `claude-sonnet-5` | $0.30 | $2.50 | $2.00* | $10.00* |
| 🔴 Top Tier | `claude-opus-4` | `claude-opus-4` | $5.00 | $25.00 | $5.00 | $25.00 |
| 🟡 Mid Tier | `gemini-2.5-flash` | `gemini-2.5-pro` | $0.30 | $2.50 | $1.25 | $10.00 |
| 🟢 Low Tier | `gemini-3.1-flash-lite` | `llama-3.3-70b` | $0.25 | $1.50 | $0.10 | $0.32 |

*\*Claude Sonnet 5 is on **introductory pricing until Aug 31 2026**. After that: $3.00/$15.00 per 1M.*

---
## Part 6: Full Cost Breakdown per Search (Including Thinking Tokens)

> Fixed costs applied to every scenario:
> - 🔍 **Search APIs:** ~$0.045 (~₹4.3)
> - 🕷️ **Scrapers:** ~$0.017 (~₹1.6)
> - **Fixed overhead per search: ~$0.062 (~₹6.0)**

---

### ⚡ Scenario 0 — Current Live Setup (Gemini Direct + Deep Research)

**Fast:** `gemini-2.5-flash` · **Complex:** `gemini-2.5-pro` · **Deep Research:** Gemini Interactions API
*Thinking enabled (billed as output).*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Flash) | 6,200 | 4,100 | 1,820 | 5,920 | $0.0167 |
| Complex agents (Pro) | 69,620 | 4,800 | 9,850 | 14,650 | $0.2335 |
| Deep Research (planning + ingestion) | ~75,000 | ~8,000 | ~12,000 | 20,000 | $0.2938 |
| Search APIs (Serper + Tavily) | — | — | — | — | $0.0450 |
| Scrapers (Decodo + Browserbase) | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.6060** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.606 (~₹58.4)** (Up from ₹43.7 due to thinking) |
| 💰 **Cost/1000 searches** | **~$606 (~₹58,418)** |
| ⏱️ **Total time** | **~4–6 min** (dominated by Deep Research) |
| ✅ **Quality** | ⭐⭐⭐⭐⭐ — Best research synthesis with native Google grounding |
| 🔑 **Keys needed** | `GEMINI_API_KEY` + `SERPER_API_KEY` + `TAVILY_API_KEY` + `DECODO_API_KEY` + `BROWSERBASE_API_KEY` |

---

### 🅰️ Scenario A — Claude Haiku 4.5 (Fast) + Claude Sonnet 5 (Complex)

**Fast:** `anthropic/claude-haiku-4.5` · **Complex:** `anthropic/claude-sonnet-5`
*Thinking enabled (billed as output).*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Haiku 4.5) | 6,200 | 4,100 | 1,820 | 5,920 | $0.0358 |
| Complex agents (Sonnet 5) | 69,620 | 4,800 | 9,850 | 14,650 | $0.2857 |
| Search APIs | — | — | — | — | $0.0450 |
| Scrapers | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.3835** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.384 (~₹37.0)** (Up from ₹26.2 due to thinking) |
| 💰 **Cost/1000 searches** | **~$384 (~₹36,969)** |
| ⏱️ **Total time** | **~1–2 min** (no Deep Research) |
| ✅ **Quality** | ⭐⭐⭐⭐½ — Haiku is very capable for classification/email; Sonnet 5 excels at structured extraction |
| ⚠️ **Note** | Sonnet 5 reverts to **$3.00/$15.00** after Aug 31 2026 → cost rises to **~$0.526 (~₹50.7)** |

---

### 🅱️ Scenario B — Gemini Flash-Lite (Fast) + Gemini 2.5 Pro (Complex)

**Fast:** `google/gemini-3.1-flash-lite` · **Complex:** `google/gemini-2.5-pro`
*Thinking enabled ONLY on Complex (Pro). Flash-Lite does not support thinking.*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Flash-Lite) | 6,200 | 4,100 | 0 | 4,100 | $0.0077 |
| Complex agents (Pro) | 69,620 | 4,800 | 9,850 | 14,650 | $0.2335 |
| Search APIs | — | — | — | — | $0.0450 |
| Scrapers | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.3032** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.303 (~₹29.2)** (Up from ₹19.6 due to thinking on Pro) |
| 💰 **Cost/1000 searches** | **~$303 (~₹29,228)** |
| ⏱️ **Total time** | **~1–2 min** (no Deep Research) |
| ✅ **Quality** | ⭐⭐⭐⭐ — Flash-Lite handles simple agents well; Pro handles heavy extraction accurately |
| ⚠️ **Risk** | Flash-Lite may struggle on multi-field classification edge cases — monitor accuracy |

---

### 🅲 Scenario C — Gemini Flash (Fast) + Claude Sonnet 5 (Complex)

**Fast:** `google/gemini-2.5-flash` · **Complex:** `anthropic/claude-sonnet-5`
*Thinking enabled on both (billed as output).*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Flash) | 6,200 | 4,100 | 1,820 | 5,920 | $0.0167 |
| Complex agents (Sonnet 5) | 69,620 | 4,800 | 9,850 | 14,650 | $0.2857 |
| Search APIs | — | — | — | — | $0.0450 |
| Scrapers | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.3644** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.364 (~₹35.1)** (Up from ₹24.9 due to thinking) |
| 💰 **Cost/1000 searches** | **~$364 (~₹35,128)** |
| ⏱️ **Total time** | **~1–2 min** (no Deep Research) |
| ✅ **Quality** | ⭐⭐⭐⭐½ — Best cross-provider combo: Gemini Flash is fast/cheap; Sonnet 5 is top for structured scraping |
| ⚠️ **Note** | Sonnet 5 price rises after Aug 31 → cost rises to **~$0.507 (~₹48.9)** |

---

### 🔴 Scenario 1 — Top Tier (Claude Opus 4 for everything)

**Fast + Complex:** `anthropic/claude-opus-4`
*Opus does not have a separate thinking pricing model, but outputs larger raw reasoning chains.*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Opus 4) | 6,200 | 4,100 | 1,820 | 5,920 | $0.1790 |
| Complex agents (Opus 4) | 69,620 | 4,800 | 9,850 | 14,650 | $0.7144 |
| Search APIs | — | — | — | — | $0.0450 |
| Scrapers | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.9554** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.955 (~₹92.1)** (Up from ₹63.0 due to reasoning outputs) |
| 💰 **Cost/1000 searches** | **~$955 (~₹92,101)** |
| ⏱️ **Total time** | **~1–2 min** |
| ✅ **Quality** | ⭐⭐⭐⭐⭐ — Overkill for most agents but highest accuracy across the board |

---

### 🟡 Scenario 2 — Mid Tier (Gemini 2.5 Flash + Pro via OpenRouter)

**Fast:** `google/gemini-2.5-flash` · **Complex:** `google/gemini-2.5-pro`
*Thinking enabled on both (billed as output).*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Flash) | 6,200 | 4,100 | 1,820 | 5,920 | $0.0167 |
| Complex agents (Pro) | 69,620 | 4,800 | 9,850 | 14,650 | $0.2335 |
| Search APIs | — | — | — | — | $0.0450 |
| Scrapers | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.3122** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.312 (~₹30.1)** (Up from ₹19.9 due to thinking) |
| 💰 **Cost/1000 searches** | **~$312 (~₹31,096)** |
| ⏱️ **Total time** | **~1–2 min** |
| ✅ **Quality** | ⭐⭐⭐⭐ — Same models as current, via OpenRouter. No Deep Research. |

---

### 🟢 Scenario 3 — Low Tier (Flash-Lite + Llama 3.3 70B)

**Fast:** `google/gemini-3.1-flash-lite` · **Complex:** `meta-llama/llama-3.3-70b`
*No thinking supported/enabled on either model.*

| Component | Input Tokens | Regular Output | Thinking Tokens | Effective Out | Cost |
|---|---|---|---|---|---|
| Fast agents (Flash-Lite) | 6,200 | 4,100 | 0 | 4,100 | $0.0077 |
| Complex agents (Llama 70B)| 69,620 | 4,800 | 0 | 4,800 | $0.0085 |
| Search APIs | — | — | — | — | $0.0450 |
| Scrapers | — | — | — | — | $0.0170 |
| **Total** | | | | | **~$0.0782** |

| | |
|---|---|
| 💰 **Cost/search** | **~$0.078 (~₹7.5)** (Stays identical — Llama has no thinking tokens) |
| 💰 **Cost/1000 searches** | **~$78 (~₹7,538)** |
| ⏱️ **Total time** | **~30–60s** |
| ✅ **Quality** | ⭐⭐⭐ — Very cheap but Llama 3.3 70B may miss structured details on industrial part pages |

---

## Part 7: Master Summary Table (Thinking Included)

| Scenario | Fast Model | Complex Model | LLM Cost (with thinking) | Search Cost | Scrape Cost | **Total/Search** | **Total/1,000** | Time | Quality |
|---|---|---|---|---|---|---|---|---|---|
| ⚡ **Current** | Gemini 2.5 Flash | Gemini 2.5 Pro + Deep Research | $0.544 | $0.045 | $0.017 | **$0.606 (~₹58.4)** | **~$606** | 4–6 min | ⭐⭐⭐⭐⭐ |
| 🅰️ **Haiku + Sonnet 5** | Claude Haiku 4.5 | Claude Sonnet 5 | $0.322 | $0.045 | $0.017 | **$0.384 (~₹37.0)** | **~$384** | 1–2 min | ⭐⭐⭐⭐½ |
| 🅱️ **Flash-Lite + Gemini Pro** | Gemini Flash-Lite | Gemini 2.5 Pro | $0.241 | $0.045 | $0.017 | **$0.303 (~₹29.2)** | **~$303** | 1–2 min | ⭐⭐⭐⭐ |
| 🅲 **Flash + Sonnet 5** | Gemini Flash | Claude Sonnet 5 | $0.302 | $0.045 | $0.017 | **$0.364 (~₹35.1)** | **~$364** | 1–2 min | ⭐⭐⭐⭐½ |
| 🔴 **Top Tier** | Claude Opus 4 | Claude Opus 4 | $0.893 | $0.045 | $0.017 | **$0.955 (~₹92.1)** | **~$955** | 1–2 min | ⭐⭐⭐⭐⭐ |
| 🟡 **Mid Tier** | Gemini 2.5 Flash | Gemini 2.5 Pro | $0.250 | $0.045 | $0.017 | **$0.312 (~₹30.1)** | **~$312** | 1–2 min | ⭐⭐⭐⭐ |
| 🟢 **Low Tier** | Flash-Lite | Llama 3.3 70B | $0.016 | $0.045 | $0.017 | **$0.078 (~₹7.5)** | **~$78** | 30–60s | ⭐⭐⭐ |

> [!WARNING]
> *Haiku + Sonnet 5* and *Flash + Sonnet 5* prices will increase after **August 31, 2026**, when Claude Sonnet 5 promotional pricing ends ($3.00/1M input, $15.00/1M output). After this date:
> - **Scenario A (Haiku + Sonnet 5)** rises to **$0.526 (~₹50.7) per search**.
> - **Scenario C (Flash + Sonnet 5)** rises to **$0.507 (~₹48.9) per search**.

---

> [!IMPORTANT]
> **These costs DO NOT include:**
> - Infrastructure / server hosting
> - Browserbase monthly plan fee (amortized across searches)
> - Gemini Deep Research (only in Scenario 0 — it adds ~$0.246/search)
> - ComputerUse escalation (rare but can add $0.05–$0.15 per escalated URL)

> [!TIP]
> **Best overall value: Scenario B (Flash-Lite + Gemini Pro)** at ~₹19.6/search — same quality as the current mid-tier but with Flash-Lite cutting fast-agent costs by ~35%. If you want the best extraction quality without Deep Research, **Scenario C (Flash + Sonnet 5)** is worth the slight premium over B.

> [!NOTE]
> **Tavily dominates the search cost** ($0.040 of the $0.045 fixed overhead). If you drop Tavily and use only Serper, fixed search cost drops to ~$0.005/search — saving ~₹3.8 per query.

---

## Scraper Fallback Timeline (per URL)

```
For each of the 12 URLs scraped:
├── Crawl4AI       → FREE   → succeeds ~70% of the time (~8–9 URLs)
├── Decodo         → $0.005 → handles anti-bot pages (~3–4 URLs) → $0.015 total
└── ComputerUse    → ~$0.10 → only if <3 high-score products found (rarely fires)

For form_fill URLs (~1 per search):
└── Browserbase    → $0.002 → minimum 1-min session
```
