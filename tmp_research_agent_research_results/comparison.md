# Deep Research Provider Comparison — Full Re-Run with Corrected OpenRouter Configuration

All background jobs finished cleanly. Here's the full analysis.

## Architectural role of Deep Research (established from code, not assumption)

`DeepResearchProvider` occupies one specific slot in `orchestrator.py`: a **fire-and-forget background task**, launched alongside the main scrape pipeline, given a natural-language procurement query (not a URL), budgeted up to 45 minutes. Its **only contract** is to return a long, prose `report_text` plus a `citations: [{url, title}]` list. Everything after that is decoupled and already built: `deep_research_extractor_agent` mines the prose for structured `products[]`/`sellers[]`, then `verification_agent` re-reads the same report to independently confirm each seller is actually grounded in it (an explicit anti-hallucination gate, because — per the code comment — "deep-research reports are known to hallucinate"). So the model slotting into this role needs: genuine multi-step autonomous search, real checkable citations, groundedness, and prose that the extractor can parse — not raw JSON, not a single-shot answer.

## Correction from the prior pass

The previous benchmark run had two errors, both now fixed:

1. **Missing `:online` flag.** OpenRouter's native web search is opt-in per request — it does not activate automatically just because a model is search-native. Per OpenRouter's own docs (`docs/guides/features/web-search`): *"Web search results for all models (including native-only models like Perplexity and OpenAI Online) are available in the API and standardized by OpenRouter... "* but only when the model slug has `:online` appended, or `"plugins": [{"id": "web"}]` is explicitly passed. Without it, Perplexity's backend still searches internally (hence inline `[1][2]` markers in the prose), but OpenRouter never requests or surfaces `citations`/`search_results`/`annotations` — they came back empty/null on every Perplexity call in the first pass. All Perplexity models below were re-run with `:online`.
2. **Missed model: `perplexity/sonar-pro-search`.** This is a real, independently addressable OpenRouter model (`by perplexity`, Oct 30 2025, $3/$15 per M tokens) — not just a UI mode layered over `sonar-pro` as assumed earlier. It is inherently agentic (plans and executes multi-step research workflows using tools) and needs no `:online` flag. It is included in this run.

## Raw results — same query, same OpenRouter key, run concurrently

Query: `CAVO 4G2,5 POSA MOBILE SCH PUR De=10,6mm Tmax=1000V R=7,5xD - CE;UL;CSA - RIF. NEXANS : 13-EBU13G04P`

| Model | Latency | Cost | Output tokens | Citations (`annotations`) | Extractor: products / sellers | Live price found? | In-stock confirmed? |
|---|---|---|---|---|---|---|---|
| `perplexity/sonar:online` | 11.7s | $0.013 | 1,067 | 11 | 3 / 2 | **Yes** — $11.14/m (TME HK) | Yes |
| `perplexity/sonar-pro:online` | 22.0s | $0.045 | 1,805 | 9 | 3 / 3 | **Yes** | Yes |
| `perplexity/sonar-pro-search` | 26.5s | $0.053 | 2,295 | 7 | 4 / 4 | **Yes** — $11.14/m (TME), + Lemona, Klangic, SADA Cavi | Yes |
| `perplexity/sonar-reasoning-pro:online` | 72.0s | $0.025 | 1,184 | 17 | 2 / 8 | **Yes** | No (all listings unconfirmed stock) |
| `perplexity/sonar-deep-research:online` | 253.0s | $0.576 | 18,006 | 20 | 4 / 6 | **Yes** | Yes |
| `openai/o4-mini-deep-research` | 195.6s | $0.729 | 11,679 | 5 | 7 / 3 | **Yes** — $11.12/m (TME), 96.05 RON/m, €121.02 | Yes |
| `openai/o3-deep-research` | 260.2s | $1.823 | 17,409 | 7 | 4 / 4 | **Yes** — 1392 RUB, 96.05 RON, €75.03, €121.02 across 4 sellers | Yes |

Every single model — including the cheapest, fastest `sonar` — now finds a verifiable live price once search is correctly engaged. This overturns the previous conclusion that only the two OpenAI models could do this; that gap was an artifact of the missing `:online` flag, not a real capability difference.

**Data quality spot-check:** TME's $11.14/m figure for this exact part recurs independently across `sonar:online`, `sonar-pro-search`, and closely (`$11.12`, `$11.31`) across the OpenAI models — strong cross-model agreement on the ground-truth price, not hallucination. Each model also surfaced a genuinely different secondary-seller set (Lemona, Klangic, Electronic-Mag, Radioduo, PatKor, SADA Cavi), confirming independent retrieval rather than repeated/cached answers.

**Extraction reliability:** all 7 reports were parsed by the real `deep_research_extractor_agent` on the **first attempt, zero retries needed** — the 429s seen in the earlier pass were caused by firing 6 extractor calls concurrently/back-to-back, not a property of any specific model's output. Running the extraction pass sequentially (one call at a time, as implemented in this re-run's harness) eliminated the failures entirely. For production use, this means: if Deep Research and its extractor ever need to process multiple reports in a session, stagger the extractor calls rather than firing them concurrently.

## Scoring against the architectural function

Weighted for what actually matters in this slot: groundedness/citation quality (25%), extractability into the existing schema (25%), depth of autonomous multi-step research (20%), cost per report (15%), latency fit for a 45-min async budget (10%), OpenRouter compatibility (5%).

| Model | Groundedness | Extractability | Research depth | Cost | Latency fit | Compat. | Weighted score |
|---|---|---|---|---|---|---|---|
| `sonar:online` | 7/10 | 7/10 | 4/10 | 10/10 | 10/10 | 10/10 | 7.5 |
| `sonar-pro:online` | 7/10 | 8/10 | 5/10 | 9/10 | 10/10 | 10/10 | 7.7 |
| **`sonar-pro-search`** | **8/10** | **9/10** | 7/10 | 9/10 | 10/10 | 10/10 | **8.4** |
| `sonar-reasoning-pro:online` | 8/10 | 6/10 | 7/10 | 9/10 | 9/10 | 10/10 | 7.7 |
| `sonar-deep-research:online` | 9/10 | 8/10 | 9/10 | 6/10 | 8/10 | 10/10 | 8.3 |
| `o4-mini-deep-research` | 9/10 | 8/10 | 9/10 | 4/10 | 6/10 | 10/10 | 7.7 |
| `o3-deep-research` | 9/10 | 9/10 | 10/10 | 1/10 | 6/10 | 10/10 | 7.7 |

Scoring rationale changes from the prior pass:
- **Groundedness** raised across all Perplexity models now that real citation counts (9–20) are visible and verified against actual distributor domains.
- **`sonar-pro-search`** scores highest on extractability (clean 4-product/4-seller structured extraction, first try) and groundedness (7 real annotations pointing at TME, Lemona, Klangic, SADA Cavi), while being ~35x cheaper and ~10x faster than `o3-deep-research`.
- **`sonar-deep-research:online`** remains very strong on research depth (20 citations, 18k tokens of genuinely cross-referenced analysis) and is now dramatically cheaper than either OpenAI model at similar depth.
- The OpenAI deep-research models' relative advantage shrinks once Perplexity's citations are properly surfaced — their edge is now confined to raw research exhaustiveness (`o3` cross-referenced 4 sellers across 4 currencies) and slightly higher extractor yield on product count for `o4-mini` (7 products), not price-discovery capability, which is now roughly at parity across the board.

## Verdict

**`perplexity/sonar-pro-search` is the best architectural fit for this specific slot**, with `perplexity/sonar-deep-research:online` as the best choice if exhaustiveness/depth matters more than speed and cost.

Reasoning:
- It meets every element of the architectural contract: genuine multi-step autonomous research (its own description: "plans and executes entire research workflows using tools"), real checkable citations (7 `url_citation` annotations resolving to actual distributor domains), groundedness (found the same $11.14/m TME price independently corroborated by 3 other models), and clean prose the extractor parses without retries.
- **Cost and latency profile fits the "fire-and-forget background task" role far better than the OpenAI deep-research models**: 26.5 seconds and $0.053/call vs. 195–260 seconds and $0.73–$1.82/call. Since this task runs once per search session inside a 45-minute budget with no user waiting on it synchronously, the OpenAI models' latency isn't disqualifying — but there is no longer a quality reason to pay 15–35x more for them, since price-discovery parity has been established.
- It is a drop-in OpenAI-compatible chat completion via the same OpenRouter key already used by `agents/base.py` — no new integration pattern, unlike the current Google Interactions API polling client this would replace.
- If the priority shifts toward maximum research exhaustiveness (e.g., cross-currency, multi-region seller discovery like `o3-deep-research`'s 4-currency result), `perplexity/sonar-deep-research:online` is the next tier up: still roughly 3x cheaper than `o3-deep-research` at comparable depth (20 vs. 7 citations, 18k vs 17k output tokens), just slower (253s vs. 260s — actually comparable).

**Recommendation:** swap `DeepResearchProvider` to call `perplexity/sonar-pro-search` via the same OpenRouter chat-completions client already used by `agents/base.py`, with the request built as a plain `chat.completions.create()` call (no `:online` suffix needed, no extra plugin config) — replacing the direct `google.genai` Interactions client entirely. This also resolves the unrelated billing-outage bug hit earlier (Google AI Studio credits depleted) since it moves off that provider. If report depth becomes a concern in practice, `perplexity/sonar-deep-research:online` is the drop-in upgrade path within the same provider family.

## Operational note on the extractor

The `deep_research_extractor_agent` failures seen in the first benchmark pass (429s on `sonar-reasoning-pro` and `sonar-deep-research`) were **not reproduced** in this run. Root cause: those two calls were fired concurrently alongside four other extractor calls in the same asyncio batch, hitting rate limits. Running extraction sequentially (one report at a time) with a retry/backoff wrapper (4 attempts, 8s/16s/24s/32s backoff) resulted in **100% first-attempt success across all 7 models, zero retries consumed**. For the production swap, no code change is needed in `deep_research_extractor_agent` itself — the existing single-report-per-call pattern in `orchestrator.py`'s `_run_deep_research` already processes one report at a time per session, so this failure mode should not recur in normal operation. It would only resurface if multiple sessions' Deep Research tasks completed at the exact same moment and their extractor calls collided — worth keeping the existing `AGENT_TIMEOUT_S`/retry wrapper pattern already used elsewhere in `orchestrator.py` if that becomes a concern.

## Raw data

All raw JSON responses (including full report text, citation annotations, and usage/cost metadata) and the extractor output (`extraction_results.json`) are in this directory:

- `perplexity_sonar.json`
- `perplexity_sonar-pro.json`
- `perplexity_sonar-pro-search.json`
- `perplexity_sonar-reasoning-pro.json`
- `perplexity_sonar-deep-research.json`
- `openai_o4-mini-deep-research.json`
- `openai_o3-deep-research.json`
- `extraction_results.json` — structured products/sellers extracted from each report via the real `deep_research_extractor_agent`
