import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ProcessOverlap(Base):
    __tablename__ = "process_overlaps"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("diagnostics.id"))
    process_a_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("processes.id"))
    process_b_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("processes.id"))
    step_a_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("process_steps.id"))
    step_b_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("process_steps.id"))
    overlap_type: Mapped[str | None] = mapped_column(String(50))  # task_overlap, data_overlap, broken_chain
    description: Mapped[str | None] = mapped_column(Text)
    combined_hours_week: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    combined_annual_cost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    diagnostic: Mapped["Diagnostic"] = relationship("Diagnostic", back_populates="process_overlaps")  # noqa: F821
    process_a: Mapped["Process"] = relationship("Process", foreign_keys=[process_a_id])  # noqa: F821
    process_b: Mapped["Process"] = relationship("Process", foreign_keys=[process_b_id])  # noqa: F821
    step_a: Mapped["ProcessStep | None"] = relationship("ProcessStep", foreign_keys=[step_a_id])  # noqa: F821
    step_b: Mapped["ProcessStep | None"] = relationship("ProcessStep", foreign_keys=[step_b_id])  # noqa: F821
