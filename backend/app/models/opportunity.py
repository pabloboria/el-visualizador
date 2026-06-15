import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Opportunity(Base):
    __tablename__ = "opportunities"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("diagnostics.id"))
    process_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("processes.id"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    opportunity_type: Mapped[str | None] = mapped_column(String(50))  # quick_win, strategic, nice_to_have
    engine: Mapped[str | None] = mapped_column(String(50))
    layer: Mapped[str | None] = mapped_column(String(50))
    impact_score: Mapped[int | None] = mapped_column(Integer)   # 1-10
    effort_score: Mapped[int | None] = mapped_column(Integer)   # 1-10
    estimated_weeks: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(50), default="identified")
    priority_order: Mapped[int | None] = mapped_column(Integer)
    evidence_quotes: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    diagnostic: Mapped["Diagnostic"] = relationship("Diagnostic", back_populates="opportunities")  # noqa: F821
    process: Mapped["Process | None"] = relationship("Process", back_populates="opportunities")  # noqa: F821
    roi_calculation: Mapped["ROICalculation | None"] = relationship("ROICalculation", back_populates="opportunity", uselist=False)  # noqa: F821
