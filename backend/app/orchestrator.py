from __future__ import annotations
import asyncio
import json
import logging
import uuid
from typing import Dict
from app.agents.clarification_agent import clarification_agent
from app.agents.requirement_agent import requirement_agent
from app.agents.query_generator_agent import query_generator_agent
from app.agents.classifier_agent import classifier_agent
from app.agents.scraper_agent import scraper_agent
from app.agents.form_agent import form_agent
from app.agents.email_agent import email_agent
from app.agents.deep_research_extractor_agent import deep_research_extractor_agent
from app.agents.verification_agent import verification_agent
from app.scraping.adapter_factory import AdapterFactory, SessionScrapeContext
from app.search.serper_provider import SerperProvider
from app.search.tavily_provider import TavilyProvider
from app.research.deep_research_provider import DeepResearchProvider
from app.research.perplexity_sonar_provider import PerplexitySonarProvider
from app.utils.source_labels import DEEP_RESEARCH, PERPLEXITY_SONAR, normalize_source
from app.utils.url_utils import deduplicate_results
from app.utils.scoring import compute_reliability
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core import db_ops
from pydantic_ai.usage import RunUsage

logger = logging.getLogger(__name__)

# Cap the candidate set before the (LLM-backed) classify + scrape stages.
# Increased to 500 to support finding 30-500 sellers across multiple markets.
MAX_RESULTS_TO_CLASSIFY = 500
# Bounded concurrency for classification — keeps Gemini calls parallel but polite.
CLASSIFY_CONCURRENCY = 8
# Hard ceiling for any single LLM agent call. Without this a hung Gemini/Anthropic
# request would keep the pipeline coroutine awaiting forever, leaving the session
# stuck in "running" (the zombie-session bug).
AGENT_TIMEOUT_S = 90
# The extractor reads a 20k+ char report in one shot, so it needs more headroom
# than a per-page agent call.
DEEP_RESEARCH_EXTRACT_TIMEOUT_S = 180
# Verification re-reads the same long report to judge each extracted seller, so it
# gets the same generous ceiling as extraction.
VERIFICATION_TIMEOUT_S = 180

# Per-session token usage accumulators (main pipeline + any Deep Research agent
# calls sharing the same session_id). Cleared in cleanup_session().
_session_usage: Dict[str, RunUsage] = {}


def _usage_for(session_id: str) -> RunUsage:
    return _session_usage.setdefault(session_id, RunUsage())


def get_session_usage(session_id: str) -> RunUsage | None:
    return _session_usage.get(session_id)


async def _run_agent(agent, prompt: str, timeout: float = AGENT_TIMEOUT_S, session_id: str | None = None):
    """Run a pydantic-ai agent with a hard timeout so it can never hang the pipeline.

    When session_id is given, the call's token usage is accumulated into that
    session's running total so it can be reported once the pipeline completes.
    """
    result = await asyncio.wait_for(agent.run(prompt), timeout=timeout)
    if session_id is not None:
        _usage_for(session_id).incr(result.usage)
    return result

# Global memory queue for SSE
session_queues: Dict[str, asyncio.Queue] = {}


def get_queue(session_id: str) -> asyncio.Queue:
    if session_id not in session_queues:
        session_queues[session_id] = asyncio.Queue()
    return session_queues[session_id]


async def push_event(session_id: str, stage: str, data: dict = None):
    """Push to in-memory SSE queue AND persist to DB."""
    q = get_queue(session_id)
    payload = {"stage": stage}
    if data is not None:
        payload["data"] = data
    await q.put(json.dumps(payload))

    # Persist event to DB (best-effort — never block the pipeline on DB errors)
    try:
        async with AsyncSessionLocal() as db:
            await db_ops.record_event(db, uuid.UUID(session_id), stage, data)
    except Exception as e:
        logger.warning("Failed to persist pipeline event %s: %s", stage, e)


# Gemini Deep Research runs for minutes, so it is launched as a fire-and-forget
# task alongside the main pipeline rather than awaited inline. This dict tracks
# in-flight tasks per session so the SSE endpoint knows not to close the stream
# on "complete"/"error" while a report is still being synthesized.
_deep_research_tasks: Dict[str, asyncio.Task] = {}

# Perplexity Sonar Pro research tasks (similar to Deep Research)
_perplexity_sonar_tasks: Dict[str, asyncio.Task] = {}


def has_pending_deep_research(session_id: str) -> bool:
    deep_research_task = _deep_research_tasks.get(session_id)
    perplexity_task = _perplexity_sonar_tasks.get(session_id)
    return (
        (deep_research_task is not None and not deep_research_task.done()) or
        (perplexity_task is not None and not perplexity_task.done())
    )


def cleanup_session(session_id: str) -> None:
    """Drop in-memory state for a session — used when it is deleted.

    A Deep Research task can still be polling Gemini minutes after the rest of
    the pipeline finished, so it must be cancelled or it would keep running (and
    keep pushing events onto a queue nobody reads) after the session is gone.
    """
    deep_research_task = _deep_research_tasks.pop(session_id, None)
    if deep_research_task is not None and not deep_research_task.done():
        deep_research_task.cancel()
    
    perplexity_task = _perplexity_sonar_tasks.pop(session_id, None)
    if perplexity_task is not None and not perplexity_task.done():
        perplexity_task.cancel()
    
    session_queues.pop(session_id, None)
    _session_usage.pop(session_id, None)


def _launch_deep_research(session_id: str, prompt: str, specs: dict) -> None:
    query = (
        f"Find sellers, distributors, pricing, and availability for the following "
        f"procurement request. Cite sources with URLs.\n\n"
        f"Request: {prompt}\n\nExtracted specs: {json.dumps(specs)}"
    )
    task = asyncio.create_task(_run_deep_research(session_id, query, prompt))
    _deep_research_tasks[session_id] = task
    task.add_done_callback(lambda t: _deep_research_tasks.pop(session_id, None))


def _launch_perplexity_sonar(session_id: str, prompt: str, specs: dict) -> None:
    """Launch Perplexity Sonar Pro research as primary deep research method."""
    query = (
        f"Find suppliers, distributors, and vendors for the following procurement request "
        f"across LOCAL (Indian states), NATIONAL (India), and INTERNATIONAL markets.\n\n"
        f"Request: {prompt}\n\nExtracted specs: {json.dumps(specs)}"
    )
    task = asyncio.create_task(_run_perplexity_sonar(session_id, query, prompt, specs))
    _perplexity_sonar_tasks[session_id] = task
    task.add_done_callback(lambda t: _perplexity_sonar_tasks.pop(session_id, None))


async def _verify_deep_research_sellers(
    session_id: str, prompt: str, report_text: str, sellers: list
) -> dict[str, dict]:
    """Run the verification agent over the extracted sellers, keyed by lower name.

    Returns {} on any failure or when there are no sellers — callers must treat an
    empty map as "unverified", never as "rejected".
    """
    if not sellers:
        return {}
    await push_event(session_id, "deep-research-verifying", {"count": len(sellers)})
    seller_list = "\n".join(
        f"- {s.name}" + (f" ({s.website})" if getattr(s, "website", None) else "")
        for s in sellers
    )
    try:
        verification = await _run_agent(
            verification_agent,
            f"User Requirement: {prompt}\n\n"
            f"Candidate sellers to verify:\n{seller_list}\n\n"
            f"Research Report:\n{report_text}",
            timeout=VERIFICATION_TIMEOUT_S,
            session_id=session_id,
        )
    except Exception as exc:
        logger.warning("DeepResearch: verification failed for session=%s: %s", session_id, exc)
        return {}

    verdicts: dict[str, dict] = {}
    for v in verification.output.verdicts:
        key = (v.seller_name or "").strip().lower()
        if key:
            verdicts[key] = v.model_dump()
    verified_count = sum(1 for v in verdicts.values() if v.get("verified"))
    logger.info(
        "DeepResearch: verified %d/%d sellers for session=%s",
        verified_count, len(verdicts), session_id,
    )
    return verdicts


async def _run_deep_research(session_id: str, query: str, prompt: str) -> None:
    """Runs Deep Research, extracts structured findings, and emits SSE events.

    Never raises — this runs detached from the main pipeline coroutine, so an
    unhandled exception here would only surface in the asyncio default handler
    and leave the frontend waiting forever.
    """
    sid = uuid.UUID(session_id)
    await push_event(session_id, "deep-research-started")
    try:
        report = await DeepResearchProvider().research(query)
    except Exception as exc:
        logger.error("DeepResearch: unhandled error for session=%s: %s", session_id, exc)
        await push_event(session_id, "deep-research-failed", {"error": str(exc)})
        return

    if report.status != "completed":
        stage = "deep-research-timeout" if report.status == "timeout" else "deep-research-failed"
        await push_event(session_id, stage, report.model_dump())
        return

    payload = report.model_dump()
    payload["products"] = []
    payload["sellers"] = []

    # Turn the prose report into rows the results panel can render. A failure here
    # must still surface the report itself, so it's caught independently.
    try:
        report_text = (report.report_text or "")[:30000]
        extraction = await _run_agent(
            deep_research_extractor_agent,
            f"User Request: {prompt}\n\nResearch Report:\n{report_text}",
            timeout=DEEP_RESEARCH_EXTRACT_TIMEOUT_S,
            session_id=session_id,
        )
        result = extraction.output

        # Verify each extracted seller against the report before trusting it —
        # Deep Research is prone to inventing distributors. A failure here must not
        # sink the findings, so verdicts default to empty (sellers persist unverified).
        verdicts_by_name = await _verify_deep_research_sellers(
            session_id, prompt, report_text, result.sellers
        )

        async with AsyncSessionLocal() as db:
            products, sellers = await db_ops.persist_deep_research_findings(
                db,
                sid,
                [p.model_dump() for p in result.products],
                [s.model_dump() for s in result.sellers],
                source=DEEP_RESEARCH,
                verdicts_by_name=verdicts_by_name,
            )
        payload["products"] = products
        payload["sellers"] = sellers
        logger.info(
            "DeepResearch: extracted %d products, %d sellers for session=%s",
            len(products), len(sellers), session_id,
        )
    except Exception as exc:
        logger.warning("DeepResearch: extraction/persist failed for %s: %s", session_id, exc)

    await push_event(session_id, "deep-research-complete", _with_usage(session_id, payload))


async def _run_perplexity_sonar(session_id: str, query: str, prompt: str, specs: dict) -> None:
    """Runs Perplexity Sonar Pro research, extracts structured findings, and emits SSE events.

    This is the PRIMARY deep research method, with Gemini as fallback.
    Never raises — this runs detached from the main pipeline coroutine.
    """
    sid = uuid.UUID(session_id)
    await push_event(session_id, "deep-research-started")
    try:
        report = await PerplexitySonarProvider().research(query, prompt, specs)
    except Exception as exc:
        logger.error("PerplexitySonar: unhandled error for session=%s: %s", session_id, exc)
        await push_event(session_id, "deep-research-failed", {"error": str(exc)})
        return

    if report.status != "completed":
        stage = "deep-research-timeout" if report.status == "timeout" else "deep-research-failed"
        await push_event(session_id, stage, report.model_dump())
        return

    payload = report.model_dump()
    payload["products"] = []
    payload["sellers"] = []

    # Extract structured findings from the Perplexity report
    try:
        report_text = (report.report_text or "")[:30000]
        extraction = await _run_agent(
            deep_research_extractor_agent,
            f"User Request: {prompt}\n\nResearch Report:\n{report_text}",
            timeout=DEEP_RESEARCH_EXTRACT_TIMEOUT_S,
            session_id=session_id,
        )
        result = extraction.output

        # Verify extracted sellers against the report
        verdicts_by_name = await _verify_deep_research_sellers(
            session_id, prompt, report_text, result.sellers
        )

        async with AsyncSessionLocal() as db:
            products, sellers = await db_ops.persist_deep_research_findings(
                db,
                sid,
                [p.model_dump() for p in result.products],
                [s.model_dump() for s in result.sellers],
                source=PERPLEXITY_SONAR,
                verdicts_by_name=verdicts_by_name,
            )
        payload["products"] = products
        payload["sellers"] = sellers
        logger.info(
            "PerplexitySonar: extracted %d products, %d sellers for session=%s",
            len(products), len(sellers), session_id,
        )
    except Exception as exc:
        logger.warning("PerplexitySonar: extraction/persist failed for %s: %s", session_id, exc)

    await push_event(session_id, "deep-research-complete", _with_usage(session_id, payload))


def _with_usage(session_id: str, payload: dict) -> dict:
    """Attach the session's cumulative token usage snapshot to a payload."""
    usage = _usage_for(session_id)
    payload["token_usage"] = {
        "input_tokens": usage.input_tokens,
        "output_tokens": usage.output_tokens,
        "total_tokens": usage.total_tokens,
        "requests": usage.requests,
    }
    return payload


async def run_search_pipeline(session_id: str, prompt: str):
    """Executes the full multi-agent search pipeline and emits SSE events."""
    sid = uuid.UUID(session_id)
    search_log_id = None
    try:
        # Create search log entry
        try:
            async with AsyncSessionLocal() as db:
                search_log_id = await db_ops.create_search_log(
                    db, sid, prompt, search_method="standard_pipeline"
                )
        except Exception as e:
            logger.warning("Failed to create search log: %s", e)
        
        # 1. Specs
        await push_event(session_id, "typing-specs")
        req_result = await _run_agent(requirement_agent, prompt, session_id=session_id)
        await asyncio.sleep(1)
        specs = req_result.output.model_dump()
        await push_event(session_id, "specs", specs)

        # Persist RequirementSchema row (Item 2)
        try:
            async with AsyncSessionLocal() as db:
                await db_ops.persist_requirement(db, sid, specs)
        except Exception as e:
            logger.warning("Failed to persist requirement: %s", e)

        # Kick off deep research in the background — runs in parallel with
        # the rest of the pipeline (minutes-long) rather than blocking any stage.
        # Perplexity Sonar Pro is PRIMARY, Gemini Deep Research is FALLBACK
        if settings.OPENROUTER_API_KEY:
            _launch_perplexity_sonar(session_id, prompt, specs)
        elif settings.GEMINI_DEEP_RESEARCH_API_KEY or settings.GEMINI_API_KEY:
            _launch_deep_research(session_id, prompt, specs)

        # 2. Searching — fan out all queries to both providers concurrently
        await push_event(session_id, "searching")
        query_result = await _run_agent(query_generator_agent, json.dumps(specs), session_id=session_id)

        queries = [q.text for q in query_result.output.queries]
        generated_queries = [q.model_dump() for q in query_result.output.queries]
        
        # Update search log with generated queries
        if search_log_id:
            try:
                async with AsyncSessionLocal() as db:
                    await db_ops.update_search_log(
                        db, search_log_id,
                        status="running",
                        queries_generated=len(queries),
                        generated_queries=generated_queries
                    )
            except Exception as e:
                logger.warning("Failed to update search log with queries: %s", e)
        
        await push_event(session_id, "search-queries", {"queries": generated_queries})
        
        serper = SerperProvider()
        tavily = TavilyProvider()
        search_tasks = [
            *(serper.search(q) for q in queries),
            *(tavily.search(q) for q in queries),
        ]
        raw_batches = await asyncio.gather(*search_tasks, return_exceptions=True)
        raw_results = []
        for batch in raw_batches:
            if isinstance(batch, list):
                raw_results.extend(batch)
        search_results = deduplicate_results(raw_results)
        await push_event(session_id, "search-done")

        # 3. Classification — cap the candidate set, then classify concurrently
        await push_event(session_id, "typing-dedup")
        search_results = search_results[:MAX_RESULTS_TO_CLASSIFY]
        logger.info(f"Classifying {len(search_results)} search results (concurrency={CLASSIFY_CONCURRENCY})")
        classify_sem = asyncio.Semaphore(CLASSIFY_CONCURRENCY)

        async def classify_one(sr) -> dict:
            async with classify_sem:
                try:
                    c = await _run_agent(
                        classifier_agent,
                        json.dumps({"url": sr.url, "title": sr.title, "snippet": sr.snippet}),
                        session_id=session_id,
                    )
                    page_type = c.output.classified[0].result_type if c.output.classified else "unknown"
                    logger.info(f"Classified {sr.url} as {page_type}")
                    return {"url": sr.url, "type": page_type}
                except Exception as e:
                    logger.error(f"Failed to classify {sr.url}: {e}")
                    return {"url": sr.url, "type": "unknown"}

        classified_results = await asyncio.gather(*(classify_one(sr) for sr in search_results))

        await asyncio.sleep(1)
        await push_event(session_id, "dedup", {
            "products": len([r for r in classified_results if r["type"] == "direct_product"]),
            "sellers": len([r for r in classified_results if r["type"] == "potential_seller"]),
            "forms": len([r for r in classified_results if r["type"] == "form_fill"]),
        })

        # 4. Concurrent scraping bounded by Semaphore(5) (Item 5)
        await push_event(session_id, "scraping-products")
        scraper_factory = AdapterFactory()
        scrape_ctx = SessionScrapeContext(session_id=session_id)
        sem = asyncio.Semaphore(5)

        async def scrape_one(item: dict) -> dict | None:
            url = item["url"]
            async with sem:
                try:
                    async with AsyncSessionLocal() as scrape_db:
                        page_content, adapter_used = await scraper_factory.scrape(
                            url, ctx=scrape_ctx, db=scrape_db, session_id=session_id
                        )
                    input_text = f"User Request: {prompt}\n\nPage Text: {page_content.text[:15000]}"
                    extracted = await _run_agent(scraper_agent, input_text, session_id=session_id)
                    result_dict = extracted.output.model_dump()
                    # Update gate context with the match score for this product
                    score = result_dict.get("match_score") or 0.0
                    scrape_ctx.record_product_score(float(score))
                    return {"item": item, "res": result_dict, "adapter": adapter_used}
                except Exception as e:
                    logger.warning("Failed to scrape or extract %s: %s", url, e)
                    return None

        scrape_tasks = [
            scrape_one(item) for item in classified_results
            if item["type"] in ("direct_product", "potential_seller")
        ]
        scrape_outputs = await asyncio.gather(*scrape_tasks)

        final_products = []
        # seller_row_id may be None when DB write fails; we keep email anyway
        seller_email_pairs: list[dict] = []  # {seller_id, name, email}

        for out in scrape_outputs:
            if out is None:
                continue
            item, res_dict = out["item"], out["res"]
            url = item["url"]
            source = normalize_source(out["adapter"])

            # Persist Product + Seller rows and capture the seller DB id
            seller_db_id: uuid.UUID | None = None
            try:
                async with AsyncSessionLocal() as db:
                    seller_db_id = await db_ops.persist_product_and_seller(
                        db, sid, url, res_dict, item["type"], source=source
                    )
            except Exception as e:
                logger.warning("Failed to persist product/seller for %s: %s", url, e)

            sel = res_dict.get("seller", {})

            if item["type"] == "direct_product":
                sel_score = None
                if sel.get("name"):
                    sel_score, _ = compute_reliability({**sel, "source_url": url})
                final_products.append({
                    "title": res_dict["product"].get("product_name") or "Unknown Product",
                    "url": url,
                    "price": f"{res_dict['product'].get('price', '')} {res_dict['product'].get('currency', '')}".strip() or "Contact for price",
                    "seller": sel.get("name") or "Unknown Seller",
                    "sellerReliability": sel_score,
                    "sellerLocation": sel.get("city"),
                    "sellerVerified": False,
                    "matchScore": res_dict.get("match_score", 0.0),
                    "matchReason": res_dict.get("match_reasoning", ""),
                    "source": source,
                })

            if sel.get("email"):
                seller_email_pairs.append({
                    "seller_id": seller_db_id,
                    "name": sel.get("name"),
                    "email": sel["email"],
                })

        # --- Uniqueness and Accuracy Filter Layer ---
        unique_products = {}
        for p in final_products:
            url = p["url"]
            # Deduplicate by URL, keeping the one with the highest match score
            if url not in unique_products or p["matchScore"] > unique_products[url]["matchScore"]:
                # Calculate accuracy percentage based on match score and seller reliability
                base_accuracy = float(p.get("matchScore") or 0.0)
                # Add "accuracy" field for the UI
                p["accuracy"] = f"{int(base_accuracy)}%"
                unique_products[url] = p
        
        # Convert back to list and sort by accuracy (matchScore) descending
        final_products = list(unique_products.values())
        final_products.sort(key=lambda x: x.get("matchScore", 0.0), reverse=True)
        # --------------------------------------------

        await push_event(session_id, "scraping-products", final_products)

        # 5. Sellers — load from persisted rows so the event reflects DB state
        await push_event(session_id, "typing-sellers")
        await asyncio.sleep(1)
        try:
            async with AsyncSessionLocal() as db:
                seller_rows = await db_ops.get_sellers_for_session(db, sid)
            final_sellers = [db_ops.seller_to_payload(r) for r in seller_rows]
        except Exception as e:
            logger.warning("Failed to load sellers from DB: %s", e)
            final_sellers = []
        await push_event(session_id, "sellers", final_sellers)

        # 6. Email drafts — one per seller with a contact email
        draft_threads: list[dict] = []
        if seller_email_pairs and specs:
            req_summary = json.dumps(specs)
            for sp in seller_email_pairs:
                try:
                    email_result = await _run_agent(
                        email_agent,
                        f"Seller: {sp['name']}\n\nRequirement:\n{req_summary}",
                        session_id=session_id,
                    )
                    er = email_result.output
                    async with AsyncSessionLocal() as db:
                        thread, _ = await db_ops.persist_email_draft(
                            db,
                            session_id=sid,
                            seller_id=sp["seller_id"],
                            to_email=sp["email"],
                            seller_name=sp["name"],
                            subject=er.subject,
                            body_html=er.body_html,
                            body_text=er.body_text,
                        )
                    draft_threads.append({
                        "thread_id": str(thread.id),
                        "to_email": sp["email"],
                        "seller_name": sp["name"],
                        "subject": er.subject,
                        "status": "draft",
                    })
                    logger.info("Email draft created for seller %s (thread %s)", sp["name"], thread.id)
                except Exception as e:
                    logger.warning("Failed to draft email for %s <%s>: %s", sp["name"], sp["email"], e)

        # 7. Forms — invoke form_agent + fill_form for form_fill URLs
        await push_event(session_id, "typing-forms")
        await asyncio.sleep(1)
        form_results: list[dict] = []
        form_urls = [r["url"] for r in classified_results if r["type"] == "form_fill"]
        for form_url in form_urls:
            try:
                form_analysis = await _run_agent(
                    form_agent,
                    f"URL: {form_url}\n\nRequirement:\n{json.dumps(specs)}",
                    session_id=session_id,
                )
                fa = form_analysis.output
                fill_result = None
                submission_status = "skipped"
                response_text = None

                if fa.can_auto_submit:
                    async with AsyncSessionLocal() as scrape_db:
                        bb_adapter = scraper_factory.browserbase_adapter
                        fill_result = await bb_adapter.fill_form(form_url, fa.filled_values)
                    submission_status = "submitted" if fill_result.success else "failed"
                    response_text = fill_result.error if fill_result and not fill_result.success else None

                async with AsyncSessionLocal() as db:
                    fs_row = await db_ops.persist_form_submission(
                        db,
                        session_id=sid,
                        url=form_url,
                        payload=fa.filled_values,
                        status=submission_status,
                        response_text=response_text,
                    )
                form_results.append({
                    "id": str(fs_row.id),
                    "url": form_url,
                    "status": submission_status,
                    "payload": fa.filled_values,
                })
                logger.info("Form submission %s for %s", submission_status, form_url)
            except Exception as e:
                logger.warning("Failed to process form %s: %s", form_url, e)
                form_results.append({"url": form_url, "status": "error", "error": str(e)})

        await push_event(session_id, "forms", form_results)

        usage = _usage_for(session_id)
        logger.info(
            "Pipeline token usage session=%s input=%d output=%d total=%d requests=%d",
            session_id, usage.input_tokens, usage.output_tokens, usage.total_tokens, usage.requests,
        )

        await push_event(session_id, "complete", _with_usage(session_id, {
            "email_drafts": len(draft_threads),
            "form_submissions": len(form_results),
        }))

        # Mark session complete (Item 1)
        try:
            async with AsyncSessionLocal() as db:
                await db_ops.update_session_status(db, sid, "complete")
        except Exception as e:
            logger.warning("Failed to update session status: %s", e)
        
        # Update search log with final results
        if search_log_id:
            try:
                async with AsyncSessionLocal() as db:
                    # Get final counts
                    product_links = [p["url"] for p in final_products if p.get("url")]
                    seller_links = [s["url"] for s in final_sellers if s.get("url")]
                    
                    await db_ops.update_search_log(
                        db, search_log_id,
                        status="complete",
                        products_found=len(final_products),
                        sellers_found=len(final_sellers),
                        product_links=product_links,
                        seller_links=seller_links
                    )
            except Exception as e:
                logger.warning("Failed to update search log with final results: %s", e)

    except Exception as e:
        logger.error("Pipeline error: %s", e)
        await push_event(session_id, "error", {"message": str(e)})
        try:
            async with AsyncSessionLocal() as db:
                await db_ops.update_session_status(db, sid, "error")
        except Exception:
            pass
        
        # Update search log on error
        if search_log_id:
            try:
                async with AsyncSessionLocal() as db:
                    await db_ops.update_search_log(db, search_log_id, status="error")
            except Exception:
                pass
