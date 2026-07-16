from __future__ import annotations
import uuid
from sqlalchemy import String, Text, Float, Boolean, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import BaseModel

class Seller(BaseModel):
    __tablename__ = "sellers"

    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("search_sessions.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(512))
    website: Mapped[str | None] = mapped_column(Text, nullable=True)
    domain: Mapped[str | None] = mapped_column(String(256), nullable=True)
    email: Mapped[str | None] = mapped_column(String(256), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    city: Mapped[str | None] = mapped_column(String(128), nullable=True)
    country: Mapped[str | None] = mapped_column(String(64), default="India")
    business_type: Mapped[str | None] = mapped_column(String(255), nullable=True)
    year_established: Mapped[int | None] = mapped_column(nullable=True)
    gst_number: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reliability_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    reliability_details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Independent verification by the verification_agent (distinct from the GST
    # "verified" flag inside reliability_details): True/False when a verdict was
    # reached, None when the seller was never put through verification.
    verified: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    # {"confidence": 0-100, "basis": str, "concerns": [str]}
    verification_details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Which agent surfaced this seller: Crawl4AI / Decodo / ComputerUse /
    # BrowserBase / DeepResearch. Mirrors Product.scrape_adapter.
    source: Mapped[str | None] = mapped_column(String(32), nullable=True)

    session = relationship("SearchSession", back_populates="sellers")
    products = relationship("Product", back_populates="seller")
