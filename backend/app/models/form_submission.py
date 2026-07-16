from __future__ import annotations
import uuid
from sqlalchemy import String, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import BaseModel


class FormSubmission(BaseModel):
    __tablename__ = "form_submissions"

    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("search_sessions.id", ondelete="CASCADE"), index=True
    )
    url: Mapped[str] = mapped_column(Text)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    # submitted / failed / skipped (form_agent said can_auto_submit=False)
    status: Mapped[str] = mapped_column(String(32), default="pending")
    response_text: Mapped[str | None] = mapped_column(Text, nullable=True)

    session = relationship("SearchSession")
