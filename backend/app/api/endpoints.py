from __future__ import annotations
import asyncio
import uuid
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete

from app.core.database import get_db
from app.scraping.adapter_factory import AdapterFactory
from app.agents.clarification_agent import clarification_agent
from app.orchestrator import run_search_pipeline, get_queue, has_pending_deep_research, cleanup_session
from app.core import db_ops
from app.models.session import SearchSession
from app.models.product import Product
from app.models.seller import Seller
from app.models.email_thread import EmailThread, EmailMessage
from app.models.form_submission import FormSubmission
from app.models.scrape_attempt import ScrapeAttempt
import json

router = APIRouter()
scraper_factory = AdapterFactory()

CLARIFICATION_TTL = timedelta(hours=24)


class StartRequest(BaseModel):
    prompt: str


class ClarifyAnswer(BaseModel):
    question_id: str
    answer: str


class ClarifyRequest(BaseModel):
    answers: list[ClarifyAnswer]


class EvaluateRequest(BaseModel):
    url: str


@router.post("/search/start")
async def start_search(request: StartRequest, db: AsyncSession = Depends(get_db)):
    """Create a SearchSession row, run clarification, then launch the pipeline."""
    session_id = uuid.uuid4()

    try:
        result = await clarification_agent.run(request.prompt)

        if result.output.needs_clarification:
            questions = [q.model_dump() for q in result.output.questions]
            # Assign stable IDs and type defaults for the frontend MCQ component
            for i, q in enumerate(questions):
                q.setdefault("id", str(i))
                q.setdefault("type", "single")
            await db_ops.create_session(db, session_id, request.prompt)
            await db_ops.save_clarification_questions(db, session_id, questions)
            return {
                "session_id": str(session_id),
                "status": "pending_clarification",
                "clarification_questions": questions,
            }

        await db_ops.create_session(db, session_id, request.prompt)
        asyncio.create_task(run_search_pipeline(str(session_id), request.prompt))

        return {
            "session_id": str(session_id),
            "status": "clarified",
            "clarification_questions": [],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/search/{session_id}/clarify")
async def submit_clarification(
    session_id: str,
    request: ClarifyRequest,
    db: AsyncSession = Depends(get_db),
):
    """Accept MCQ answers (or empty list to skip) and resume the search pipeline."""
    try:
        sid = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session_id")

    session_row = await db.get(SearchSession, sid)
    if session_row is None:
        raise HTTPException(status_code=404, detail="Session not found")

    # 24h expiry guard (check-on-read, no cron needed)
    age = datetime.now(timezone.utc) - session_row.created_at.replace(tzinfo=timezone.utc)
    if session_row.status == "awaiting_clarification" and age > CLARIFICATION_TTL:
        await db_ops.update_session_status(db, sid, "expired")
        raise HTTPException(status_code=410, detail="Session expired — please start a new search")

    if session_row.status != "awaiting_clarification":
        raise HTTPException(
            status_code=409,
            detail=f"Session is not awaiting clarification (current status: {session_row.status})",
        )

    original_prompt = session_row.original_prompt

    # Build enriched prompt when answers were provided
    if request.answers:
        questions_by_id = {
            q["id"]: q
            for q in (session_row.clarification_questions or [])
        }
        answer_lines = []
        for ans in request.answers:
            q = questions_by_id.get(ans.question_id)
            question_text = q["question"] if q else ans.question_id
            answer_lines.append(f"- {question_text}: {ans.answer}")
        enriched_prompt = (
            original_prompt
            + "\n\nAdditional clarifications provided by user:\n"
            + "\n".join(answer_lines)
        )
    else:
        enriched_prompt = original_prompt

    await db_ops.update_session_status(db, sid, "running")
    asyncio.create_task(run_search_pipeline(session_id, enriched_prompt))

    return {"session_id": session_id, "status": "running"}


@router.get("/search/{session_id}/stream")
async def stream_search_progress(session_id: str):
    """SSE endpoint for streaming real-time pipeline progress."""

    async def event_generator():
        q = get_queue(session_id)
        main_done = False
        dr_done = False
        while True:
            msg = await q.get()
            yield f"data: {msg}\n\n"

            try:
                payload = json.loads(msg)
                stage = payload.get("stage")
                if stage in ("deep-research-complete", "deep-research-failed", "deep-research-timeout"):
                    dr_done = True
                if stage in ("complete", "error"):
                    main_done = True
                # Only close once the main pipeline is done AND Deep Research has
                # either finished or was never launched — closing on DR's terminal
                # event alone would drop the stream while scraping/classification
                # (the main pipeline) is still running.
                if main_done and (dr_done or not has_pending_deep_research(session_id)):
                    break
            except Exception:
                pass

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/search/{session_id}/results")
async def get_search_results(session_id: str, db: AsyncSession = Depends(get_db)):
    """Return persisted Products/Sellers for a completed session (safe after SSE closes)."""
    try:
        sid = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session_id")

    # Verify session exists
    session_row = await db.get(SearchSession, sid)
    if session_row is None:
        raise HTTPException(status_code=404, detail="Session not found")

    products_rows = (await db.execute(
        select(Product).where(Product.session_id == sid)
    )).scalars().all()

    sellers_rows = await db_ops.get_sellers_for_session(db, sid)
    sellers_by_id = {r.id: r for r in sellers_rows}

    def _product_payload(r: Product) -> dict:
        seller = sellers_by_id.get(r.seller_id) if r.seller_id else None
        return {
            "id": str(r.id),
            "title": r.product_name or "Unknown Product",
            "name": r.product_name or "Unknown Product",
            "url": r.url,
            "price": r.price,
            "priceRange": r.price_range,
            "currency": r.currency or "INR",
            "seller": seller.name if seller else None,
            "sellerName": seller.name if seller else None,
            "sellerReliability": seller.reliability_score if seller else None,
            "sellerVerified": bool(seller.verified) if seller else False,
            "sellerLocation": seller.city if seller else None,
            "matchScore": r.match_score,
            "matchReason": r.match_reasoning,
            "matchReasoning": r.match_reasoning,
            "description": r.description or "",
            "specs": r.specs or {},
            "source": r.scrape_adapter,
        }

    return {
        "session_id": session_id,
        "status": session_row.status,
        "prompt": session_row.original_prompt,
        "clarification_questions": session_row.clarification_questions or [],
        "products": [_product_payload(r) for r in products_rows],
        "sellers": [db_ops.seller_to_payload(r) for r in sellers_rows],
        "forms": [],
    }


@router.get("/sessions")
async def list_sessions(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Paginated list of sessions, newest first, with product/seller counts."""
    offset = (page - 1) * per_page

    total_count = (await db.execute(select(func.count()).select_from(SearchSession))).scalar_one()

    rows = (await db.execute(
        select(SearchSession)
        .order_by(SearchSession.created_at.desc())
        .offset(offset)
        .limit(per_page)
    )).scalars().all()

    sessions = []
    for row in rows:
        product_count = (await db.execute(
            select(func.count()).select_from(Product).where(Product.session_id == row.id)
        )).scalar_one()
        seller_count = (await db.execute(
            select(func.count()).select_from(Seller).where(Seller.session_id == row.id)
        )).scalar_one()
        sessions.append({
            "id": str(row.id),
            "prompt": row.original_prompt,
            "status": row.status,
            "created_at": row.created_at.isoformat(),
            "product_count": product_count,
            "seller_count": seller_count,
        })

    return {
        "sessions": sessions,
        "total": total_count,
        "page": page,
        "per_page": per_page,
    }


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a session and everything hanging off it."""
    try:
        sid = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session_id")

    if await db.get(SearchSession, sid) is None:
        raise HTTPException(status_code=404, detail="Session not found")

    # Stop any Deep Research task still polling for this session before its rows go.
    cleanup_session(session_id)

    # scrape_attempts.session_id has no FK, so it is not covered by the DB-level
    # ON DELETE CASCADE the other child tables rely on — clear it explicitly.
    await db.execute(delete(ScrapeAttempt).where(ScrapeAttempt.session_id == sid))

    # A Core DELETE lets Postgres cascade. db.delete(obj) would instead try to
    # NULL the children's session_id, which violates their NOT NULL constraint.
    await db.execute(delete(SearchSession).where(SearchSession.id == sid))
    await db.commit()

    return {"deleted": session_id}


@router.get("/sessions/{session_id}")
async def get_session(session_id: str, db: AsyncSession = Depends(get_db)):
    """Full session detail including products, sellers, email threads, and form submissions."""
    try:
        sid = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session_id")

    session_row = await db.get(SearchSession, sid)
    if session_row is None:
        raise HTTPException(status_code=404, detail="Session not found")

    products_rows = (await db.execute(
        select(Product).where(Product.session_id == sid)
    )).scalars().all()

    sellers_rows = (await db.execute(
        select(Seller).where(Seller.session_id == sid)
    )).scalars().all()

    thread_rows = (await db.execute(
        select(EmailThread).where(EmailThread.session_id == sid).order_by(EmailThread.created_at)
    )).scalars().all()

    form_rows = (await db.execute(
        select(FormSubmission).where(FormSubmission.session_id == sid)
    )).scalars().all()

    return {
        "id": str(session_row.id),
        "prompt": session_row.original_prompt,
        "status": session_row.status,
        "created_at": session_row.created_at.isoformat(),
        "products": [
            {
                "title": r.product_name or "Unknown Product",
                "url": r.url,
                "price": f"{r.price or ''} {r.currency or ''}".strip() or "Contact for price",
                "matchScore": r.match_score,
                "matchReason": r.match_reasoning,
            }
            for r in products_rows
        ],
        "sellers": [
            {
                "id": str(r.id),
                "name": r.name,
                "url": r.website or r.source_url,
                "email": r.email,
                "phone": r.phone,
            }
            for r in sellers_rows
        ],
        "email_threads": [
            {
                "id": str(t.id),
                "to_email": t.to_email,
                "seller_name": t.seller_name,
                "status": t.status,
                "created_at": t.created_at.isoformat(),
            }
            for t in thread_rows
        ],
        "forms": [
            {
                "id": str(f.id),
                "url": f.url,
                "status": f.status,
            }
            for f in form_rows
        ],
    }


@router.get("/communications")
async def list_communications(db: AsyncSession = Depends(get_db)):
    """List all email threads grouped by session, with message counts."""
    threads = (await db.execute(
        select(EmailThread).order_by(EmailThread.created_at.desc())
    )).scalars().all()

    if not threads:
        return {"threads": []}

    # Group by session_id
    session_ids = list({t.session_id for t in threads})
    session_rows = (await db.execute(
        select(SearchSession).where(SearchSession.id.in_(session_ids))
    )).scalars().all()
    sessions_by_id = {s.id: s for s in session_rows}

    result = []
    for thread in threads:
        msg_count = (await db.execute(
            select(func.count()).select_from(EmailMessage).where(EmailMessage.thread_id == thread.id)
        )).scalar_one()
        session = sessions_by_id.get(thread.session_id)
        result.append({
            "id": str(thread.id),
            "session_id": str(thread.session_id),
            "session_prompt": session.original_prompt if session else None,
            "to_email": thread.to_email,
            "seller_name": thread.seller_name,
            "status": thread.status,
            "message_count": msg_count,
            "created_at": thread.created_at.isoformat(),
        })

    return {"threads": result}


@router.get("/communications/{thread_id}")
async def get_thread(thread_id: str, db: AsyncSession = Depends(get_db)):
    """Full thread with all messages."""
    try:
        tid = uuid.UUID(thread_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid thread_id")

    thread = await db.get(EmailThread, tid)
    if thread is None:
        raise HTTPException(status_code=404, detail="Thread not found")

    messages = (await db.execute(
        select(EmailMessage)
        .where(EmailMessage.thread_id == tid)
        .order_by(EmailMessage.created_at)
    )).scalars().all()

    session = await db.get(SearchSession, thread.session_id)

    return {
        "id": str(thread.id),
        "session_id": str(thread.session_id),
        "session_prompt": session.original_prompt if session else None,
        "to_email": thread.to_email,
        "seller_name": thread.seller_name,
        "status": thread.status,
        "created_at": thread.created_at.isoformat(),
        "messages": [
            {
                "id": str(m.id),
                "subject": m.subject,
                "body_text": m.body_text,
                "body_html": m.body_html,
                "direction": m.direction,
                "status": m.status,
                "is_reply": m.is_reply,
                "created_at": m.created_at.isoformat(),
            }
            for m in messages
        ],
    }


class ReplyRequest(BaseModel):
    subject: str
    body_text: str
    body_html: str | None = None


@router.post("/communications/{thread_id}/reply")
async def post_reply(thread_id: str, request: ReplyRequest, db: AsyncSession = Depends(get_db)):
    """Persist a draft reply message on a thread."""
    try:
        tid = uuid.UUID(thread_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid thread_id")

    thread = await db.get(EmailThread, tid)
    if thread is None:
        raise HTTPException(status_code=404, detail="Thread not found")

    msg = EmailMessage(
        thread_id=tid,
        subject=request.subject,
        body_text=request.body_text,
        body_html=request.body_html or request.body_text,
        direction="outbound",
        status="draft",
        is_reply=True,
    )
    db.add(msg)
    await db.commit()

    return {
        "message_id": str(msg.id),
        "thread_id": thread_id,
        "status": "draft",
    }


@router.post("/emails/{email_id}/send")
async def send_email(email_id: str, db: AsyncSession = Depends(get_db)):
    """Stub: mark an EmailThread as queued for sending."""
    try:
        tid = uuid.UUID(email_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid email_id")

    thread = await db.get(EmailThread, tid)
    if thread is None:
        raise HTTPException(status_code=404, detail="Email thread not found")

    if thread.status not in ("draft",):
        raise HTTPException(
            status_code=409,
            detail=f"Thread is already in status '{thread.status}', cannot queue again",
        )

    from sqlalchemy import update as sa_update
    await db.execute(
        sa_update(EmailThread).where(EmailThread.id == tid).values(status="queued")
    )
    await db.execute(
        sa_update(EmailMessage)
        .where(EmailMessage.thread_id == tid, EmailMessage.direction == "outbound")
        .values(status="queued")
    )
    await db.commit()

    return {"email_id": email_id, "status": "queued"}


@router.post("/emails/check-followups")
async def check_followups(db: AsyncSession = Depends(get_db)):
    """Return sent email threads with no reply after 3 days."""
    overdue = await db_ops.check_followups(db)
    return {"overdue_count": len(overdue), "overdue": overdue}


@router.post("/evaluate/scraping")
async def evaluate_scraping(request: EvaluateRequest):
    """Runs all scraping adapters concurrently on a URL to compare them."""
    try:
        results = await scraper_factory.evaluate_all(request.url)
        formatted = {}
        for adapter, res in results.items():
            if isinstance(res, str):
                formatted[adapter] = {"error": res}
            else:
                formatted[adapter] = {
                    "time_ms": res.scrape_time_ms,
                    "text_length": len(res.text) if res.text else 0,
                    "title": res.title,
                }
        return {"url": request.url, "comparison": formatted}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/logs")
async def get_logs(
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db)
):
    """Get all search logs for analytics and audit."""
    try:
        logs = await db_ops.get_all_search_logs(db, limit=limit)
        return {"logs": logs, "total": len(logs)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/logs/download")
async def download_logs(
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db)
):
    """Download search logs as JSON file."""
    try:
        logs = await db_ops.get_all_search_logs(db, limit=limit)
        
        # Create formatted JSON response
        import json
        from fastapi.responses import Response
        
        json_content = json.dumps({"logs": logs, "exported_at": datetime.now(timezone.utc).isoformat()}, indent=2)
        
        return Response(
            content=json_content,
            media_type="application/json",
            headers={
                "Content-Disposition": f"attachment; filename=search_logs_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json"
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
