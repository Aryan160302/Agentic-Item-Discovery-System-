from __future__ import annotations
import uuid
from sqlalchemy import String, Text, Float, Boolean, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import BaseModel

class Product(BaseModel):
    __tablename__ = "products"

    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("search_sessions.id", ondelete="CASCADE"))
    # Note: search_result_id omitted for brevity in this initial implementation
    seller_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("sellers.id", ondelete="SET NULL"), nullable=True)
    url: Mapped[str] = mapped_column(Text)
    product_name: Mapped[str | None] = mapped_column(String(512), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    price: Mapped[float | None] = mapped_column(Float, nullable=True)
    currency: Mapped[str | None] = mapped_column(String(8), default="INR")
    price_range: Mapped[str | None] = mapped_column(String(128), nullable=True)
    in_stock: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    specs: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    images: Mapped[list | None] = mapped_column(JSON, nullable=True)
    match_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    match_reasoning: Mapped[str | None] = mapped_column(Text, nullable=True)
    scrape_status: Mapped[str | None] = mapped_column(String(32), default="pending")
    scrape_adapter: Mapped[str | None] = mapped_column(String(32), nullable=True)
    raw_scrape_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    session = relationship("SearchSession", back_populates="products")
    seller = relationship("Seller", back_populates="products")
