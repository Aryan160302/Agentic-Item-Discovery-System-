"""Thin async helpers for writing pipeline state to PostgreSQL."""
from __future__ import annotations
import uuid
import logging
from datetime import datetime, timezone, timedelta
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.session import SearchSession, Requirement
from app.models.seller import Seller
from app.models.product import Product
from app.models.pipeline_event import PipelineEvent
from app.models.form_submission import FormSubmission
from app.models.email_thread import EmailThread, EmailMessage
from app.utils.scoring import compute_reliability

logger = logging.getLogger(__name__)


def seller_to_payload(row: Seller) -> dict:
    """Shape a persisted Seller row for the SSE event / results API.

    Pulls the reliability score and the positive-signal chips / tenure out of the
    stored reliability_details so the UI never has to recompute them, and folds in
    the independent verification verdict.
    """
    details = row.reliability_details or {}
    vdetails = row.verification_details or {}
    return {
        "id": str(row.id),
        "name": row.name,
        "url": row.website or row.source_url,
        "email": row.email,
        "phone": row.phone,
        "city": row.city,
        "country": row.country,
        "business_type": row.business_type,
        "source": row.source,
        "reliability_score": row.reliability_score,
        "positive_signals": details.get("positive_signals", []),
        "years_in_business": details.get("years_in_business", 0),
        "verified": row.verified,
        "verification_basis": vdetails.get("basis"),
        "verification_concerns": vdetails.get("concerns", []),
    }


async def create_session(db: AsyncSession, session_id: uuid.UUID, prompt: str) -> SearchSession:
    row = SearchSession(id=session_id, original_prompt=prompt, status="running")
    db.add(row)
    await db.commit()
    return row


async def update_session_status(db: AsyncSession, session_id: uuid.UUID, status: str) -> None:
    from sqlalchemy import update
    await db.execute(
        update(SearchSession).where(SearchSession.id == session_id).values(status=status)
    )
    await db.commit()


async def save_clarification_questions(
    db: AsyncSession,
    session_id: uuid.UUID,
    questions: list[dict],
) -> None:
    from sqlalchemy import update
    await db.execute(
        update(SearchSession)
        .where(SearchSession.id == session_id)
        .values(clarification_questions=questions, status="awaiting_clarification")
    )
    await db.commit()


async def persist_requirement(db: AsyncSession, session_id: uuid.UUID, specs: dict) -> None:
    row = Requirement(
        session_id=session_id,
        part_name=specs.get("part_name", ""),
        part_number=specs.get("part_number"),
        oem_brand=specs.get("oem_brand"),
        machine_model=specs.get("machine_model"),
        category=specs.get("category"),
        material=specs.get("material"),
        dimensions=specs.get("dimensions"),
        quality_standard=specs.get("quality_standard"),
        quantity=specs.get("quantity", 1),
        urgency=specs.get("urgency"),
        budget_max=specs.get("budget_max"),
        currency=specs.get("currency", "INR"),
        additional_specs=specs.get("additional_specs"),
    )
    db.add(row)
    await db.commit()


async def persist_product_and_seller(
    db: AsyncSession,
    session_id: uuid.UUID,
    source_url: str,
    res_dict: dict,
    item_type: str,
    source: str | None = None,
) -> uuid.UUID | None:
    """Persist seller (and optionally product) rows. Returns the seller's UUID or None."""
    prod = res_dict.get("product", {})
    sel = res_dict.get("seller", {})

    seller_row: Seller | None = None
    if sel.get("name"):
        score, details = compute_reliability({**sel, "source_url": source_url})
        seller_row = Seller(
            session_id=session_id,
            name=sel["name"],
            website=sel.get("website"),
            domain=_domain(sel.get("website")),
            email=sel.get("email"),
            phone=sel.get("phone"),
            address=sel.get("address"),
            city=sel.get("city"),
            country=sel.get("country") or "India",
            business_type=(sel.get("business_type") or None) and str(sel["business_type"])[:255],
            year_established=sel.get("year_established"),
            gst_number=sel.get("gst_number"),
            reliability_score=score,
            reliability_details=details,
            source_url=source_url,
            source=source,
        )
        db.add(seller_row)
        await db.flush()  # get seller_row.id before product FK

    if item_type == "direct_product":
        price_raw = prod.get("price")
        price_float: float | None = None
        try:
            price_float = float(price_raw) if price_raw is not None else None
        except (TypeError, ValueError):
            pass

        product_row = Product(
            session_id=session_id,
            seller_id=seller_row.id if seller_row else None,
            url=source_url,
            product_name=prod.get("product_name"),
            description=None,
            price=price_float,
            currency=prod.get("currency"),
            in_stock=prod.get("in_stock"),
            specs=prod.get("specs"),
            images=prod.get("images"),
            match_score=res_dict.get("match_score"),
            match_reasoning=res_dict.get("match_reasoning"),
            scrape_status="done",
            scrape_adapter=source,
        )
        db.add(product_row)

    await db.commit()
    return seller_row.id if seller_row else None


async def persist_deep_research_findings(
    db: AsyncSession,
    session_id: uuid.UUID,
    products: list[dict],
    sellers: list[dict],
    source: str = "DeepResearch",
    verdicts_by_name: dict[str, dict] | None = None,
) -> tuple[list[dict], list[dict]]:
    """Persist products/sellers extracted from a Deep Research report.

    Sellers are inserted first so products can be linked back by seller name.
    Each seller gets a deterministic reliability score and, when a verdict from
    the verification_agent is supplied (keyed by lowercased name), an independent
    verified flag. Returns the (products, sellers) payloads shaped for the SSE
    event, sellers ranked most-trustworthy first.
    """
    verdicts_by_name = verdicts_by_name or {}
    seller_ids_by_name: dict[str, uuid.UUID] = {}
    seller_rows: list[Seller] = []

    for sel in sellers:
        name = (sel.get("name") or "").strip()
        if not name:
            continue
        score, details = compute_reliability({**sel, "source_url": sel.get("website")})
        verdict = verdicts_by_name.get(name.lower())
        row = Seller(
            session_id=session_id,
            name=name,
            website=sel.get("website"),
            domain=_domain(sel.get("website")),
            email=sel.get("email"),
            phone=sel.get("phone"),
            city=sel.get("city"),
            country=sel.get("country") or "India",
            business_type=(sel.get("business_type") or None) and str(sel["business_type"])[:255],
            reliability_score=score,
            reliability_details=details,
            verified=verdict.get("verified") if verdict else None,
            verification_details=verdict,
            source_url=sel.get("website"),
            source=source,
        )
        db.add(row)
        await db.flush()
        seller_ids_by_name[name.lower()] = row.id
        seller_rows.append(row)

    # Trustworthy first: verified, then reliability, so the merged UI list leads
    # with sellers the agent confirmed. (None sorts below True/False and 0.)
    seller_rows.sort(
        key=lambda r: (r.verified is True, r.reliability_score or 0.0),
        reverse=True,
    )
    seller_payload = [seller_to_payload(r) for r in seller_rows]

    product_payload: list[dict] = []
    for prod in products:
        name = (prod.get("product_name") or "").strip()
        if not name:
            continue
        seller_name = (prod.get("seller_name") or "").strip()
        row = Product(
            session_id=session_id,
            seller_id=seller_ids_by_name.get(seller_name.lower()),
            url=prod.get("url") or "",
            product_name=name,
            price=prod.get("price"),
            currency=prod.get("currency"),
            in_stock=prod.get("in_stock"),
            match_score=prod.get("match_score"),
            match_reasoning=prod.get("match_reasoning"),
            scrape_status="done",
            scrape_adapter=source,
        )
        db.add(row)
        product_payload.append({
            "title": name,
            "url": row.url,
            "price": f"{prod.get('price') or ''} {prod.get('currency') or ''}".strip() or "Contact for price",
            "seller": seller_name or "Unknown Seller",
            "matchScore": prod.get("match_score") or 0.0,
            "matchReason": prod.get("match_reasoning") or "",
            "source": source,
        })

    await db.commit()
    return product_payload, seller_payload


async def record_event(db: AsyncSession, session_id: uuid.UUID, stage: str, payload: dict | None) -> None:
    row = PipelineEvent(session_id=session_id, stage=stage, payload=payload)
    db.add(row)
    await db.commit()


async def get_sellers_for_session(db: AsyncSession, session_id: uuid.UUID) -> list[Seller]:
    """Sellers for a session, most-trustworthy first: verified, then reliability."""
    rows = (await db.execute(
        select(Seller)
        .where(Seller.session_id == session_id)
        .order_by(
            Seller.verified.desc().nullslast(),
            Seller.reliability_score.desc().nullslast(),
        )
    )).scalars().all()
    return list(rows)


async def persist_form_submission(
    db: AsyncSession,
    session_id: uuid.UUID,
    url: str,
    payload: dict | None,
    status: str,
    response_text: str | None = None,
) -> FormSubmission:
    row = FormSubmission(
        session_id=session_id,
        url=url,
        payload=payload,
        status=status,
        response_text=response_text,
    )
    db.add(row)
    await db.commit()
    return row


async def persist_email_draft(
    db: AsyncSession,
    session_id: uuid.UUID,
    seller_id: uuid.UUID | None,
    to_email: str,
    seller_name: str | None,
    subject: str,
    body_html: str,
    body_text: str,
) -> tuple[EmailThread, EmailMessage]:
    thread = EmailThread(
        session_id=session_id,
        seller_id=seller_id,
        to_email=to_email,
        seller_name=seller_name,
        status="draft",
    )
    db.add(thread)
    await db.flush()

    msg = EmailMessage(
        thread_id=thread.id,
        subject=subject,
        body_html=body_html,
        body_text=body_text,
        direction="outbound",
        status="draft",
        is_reply=False,
    )
    db.add(msg)
    await db.commit()
    return thread, msg


async def check_followups(db: AsyncSession) -> list[dict]:
    """Return email threads in 'sent' status with no inbound reply for >= 3 days."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=3)

    sent_threads = (await db.execute(
        select(EmailThread).where(EmailThread.status == "sent")
    )).scalars().all()

    overdue = []
    for thread in sent_threads:
        has_reply = (await db.execute(
            select(EmailMessage).where(
                EmailMessage.thread_id == thread.id,
                EmailMessage.direction == "inbound",
                EmailMessage.is_reply == True,
            )
        )).scalars().first()
        if has_reply:
            continue
        sent_at = thread.updated_at.replace(tzinfo=timezone.utc)
        if sent_at <= cutoff:
            overdue.append({
                "thread_id": str(thread.id),
                "to_email": thread.to_email,
                "seller_name": thread.seller_name,
                "sent_at": sent_at.isoformat(),
                "days_since_sent": (datetime.now(timezone.utc) - sent_at).days,
            })

    return overdue


def _domain(url: str | None) -> str | None:
    if not url:
        return None
    try:
        from urllib.parse import urlparse
        return urlparse(url).netloc.lower().lstrip("www.") or None
    except Exception:
        return None


# ============================================================================
# Search Logging Functions
# ============================================================================

async def create_search_log(
    db: AsyncSession,
    session_id: uuid.UUID,
    query: str,
    search_method: str = "standard_pipeline"
) -> uuid.UUID:
    """Create a new search log entry."""
    from app.models.search_log import SearchLog
    
    log = SearchLog(
        session_id=session_id,
        query=query,
        status="initiated",
        search_method=search_method,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log.id


async def update_search_log(
    db: AsyncSession,
    log_id: uuid.UUID,
    status: str | None = None,
    products_found: int | None = None,
    sellers_found: int | None = None,
    queries_generated: int | None = None,
    generated_queries: list | None = None,
    product_links: list | None = None,
    seller_links: list | None = None,
) -> None:
    """Update an existing search log with results."""
    from app.models.search_log import SearchLog
    
    log = await db.get(SearchLog, log_id)
    if not log:
        logger.warning(f"Search log {log_id} not found for update")
        return
    
    if status:
        log.status = status
        if status in ("complete", "error"):
            log.completed_at = datetime.now(timezone.utc)
    
    if products_found is not None:
        log.products_found = products_found
    if sellers_found is not None:
        log.sellers_found = sellers_found
    if queries_generated is not None:
        log.queries_generated = queries_generated
    if generated_queries is not None:
        log.generated_queries = generated_queries
    if product_links is not None:
        log.product_links = product_links
    if seller_links is not None:
        log.seller_links = seller_links
    
    await db.commit()


async def get_all_search_logs(db: AsyncSession, limit: int = 100) -> list:
    """Get all search logs for the logs page."""
    from app.models.search_log import SearchLog
    
    logs = (await db.execute(
        select(SearchLog)
        .order_by(SearchLog.created_at.desc())
        .limit(limit)
    )).scalars().all()
    
    return [
        {
            "id": str(log.id),
            "session_id": str(log.session_id) if log.session_id else None,
            "query": log.query,
            "status": log.status,
            "products_found": log.products_found,
            "sellers_found": log.sellers_found,
            "queries_generated": log.queries_generated,
            "generated_queries": log.generated_queries,
            "product_links": log.product_links,
            "seller_links": log.seller_links,
            "created_at": log.created_at.isoformat(),
            "completed_at": log.completed_at.isoformat() if log.completed_at else None,
            "search_method": log.search_method,
        }
        for log in logs
    ]
