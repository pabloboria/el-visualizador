import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Interview(Base):
    __tablename__ = "interviews"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("diagnostics.id"))
    interviewee_name: Mapped[str] = mapped_column(String(255), nullable=False)
    interviewee_role: Mapped[str | None] = mapped_column(String(100))
    interviewee_department: Mapped[str | None] = mapped_column(String(100))
    interview_type: Mapped[str | None] = mapped_column(String(50))  # executive, operative, validation
    interview_date: Mapped[date | None] = mapped_column(Date)
    duration_minutes: Mapped[int | None] = mapped_column(Integer)
    pain_points: Mapped[list | None] = mapped_column(JSONB)
    workflow_observations: Mapped[str | None] = mapped_column(Text)
    opportunities_detected: Mapped[list | None] = mapped_column(JSONB)
    key_quotes: Mapped[list | None] = mapped_column(JSONB)
    data_credibility: Mapped[str | None] = mapped_column(String(10))  # high, medium, low
    follow_up_needed: Mapped[bool] = mapped_column(Boolean, default=False)
    follow_up_notes: Mapped[str | None] = mapped_column(Text)
    raw_notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    diagnostic: Mapped["Diagnostic"] = relationship("Diagnostic", back_populates="interviews")  # noqa: F821
