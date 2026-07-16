from __future__ import annotations
import uuid
from sqlalchemy import String, Text, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import BaseModel


class EmailThread(BaseModel):
    __tablename__ = "email_threads"

    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("search_sessions.id", ondelete="CASCADE"), index=True
    )
    seller_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("sellers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    to_email: Mapped[str] = mapped_column(String(256))
    seller_name: Mapped[str | None] = mapped_column(String(512), nullable=True)
    # draft / queued / sent / replied / no_reply
    status: Mapped[str] = mapped_column(String(32), default="draft")

    messages = relationship("EmailMessage", back_populates="thread", order_by="EmailMessage.created_at")
    session = relationship("SearchSession")
    seller = relationship("Seller")


class EmailMessage(BaseModel):
    __tablename__ = "email_messages"

    thread_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("email_threads.id", ondelete="CASCADE"), index=True
    )
    subject: Mapped[str] = mapped_column(Text)
    body_html: Mapped[str | None] = mapped_column(Text, nullable=True)
    body_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    # outbound / inbound
    direction: Mapped[str] = mapped_column(String(16), default="outbound")
    # draft / queued / sent
    status: Mapped[str] = mapped_column(String(32), default="draft")
    is_reply: Mapped[bool] = mapped_column(Boolean, default=False)

    thread = relationship("EmailThread", back_populates="messages")
