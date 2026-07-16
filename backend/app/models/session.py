from __future__ import annotations
import uuid
from sqlalchemy import String, Text, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import BaseModel

class SearchSession(BaseModel):
    __tablename__ = "search_sessions"

    status: Mapped[str] = mapped_column(String(32), default="pending")
    original_prompt: Mapped[str] = mapped_column(Text)
    refined_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    clarification_log: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    clarification_questions: Mapped[list | None] = mapped_column(JSONB, nullable=True)

    requirements = relationship("Requirement", back_populates="session", uselist=False)
    products = relationship("Product", back_populates="session")
    sellers = relationship("Seller", back_populates="session")
    events = relationship("PipelineEvent", back_populates="session", order_by="PipelineEvent.created_at")

class Requirement(BaseModel):
    __tablename__ = "requirements"

    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("search_sessions.id", ondelete="CASCADE"))
    part_name: Mapped[str] = mapped_column(String(512))
    part_number: Mapped[str | None] = mapped_column(String(256), nullable=True)
    oem_brand: Mapped[str | None] = mapped_column(String(256), nullable=True)
    machine_model: Mapped[str | None] = mapped_column(String(256), nullable=True)
    category: Mapped[str | None] = mapped_column(String(256), nullable=True)
    material: Mapped[str | None] = mapped_column(String(256), nullable=True)
    dimensions: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    quality_standard: Mapped[str | None] = mapped_column(String(256), nullable=True)
    quantity: Mapped[int] = mapped_column(default=1)
    urgency: Mapped[str | None] = mapped_column(String(32), nullable=True)
    budget_max: Mapped[float | None] = mapped_column(nullable=True)
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    additional_specs: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    session = relationship("SearchSession", back_populates="requirements")
