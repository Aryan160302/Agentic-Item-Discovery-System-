from __future__ import annotations
import uuid
from sqlalchemy import String, Boolean, Float, Text, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.models.base import BaseModel


class ScrapeAttempt(BaseModel):
    """Per-adapter, per-domain outcome record for adapter-ordering learning."""
    __tablename__ = "scrape_attempts"

    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    domain: Mapped[str | None] = mapped_column(String(256), nullable=True)
    adapter: Mapped[str] = mapped_column(String(64), nullable=False)
    success: Mapped[bool] = mapped_column(Boolean, nullable=False)
    latency_ms: Mapped[int | None] = mapped_column(nullable=True)
    text_length: Mapped[int | None] = mapped_column(nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)

    __table_args__ = (
        Index("ix_scrape_attempts_domain_adapter", "domain", "adapter"),
        Index("ix_scrape_attempts_session_id", "session_id"),
    )
