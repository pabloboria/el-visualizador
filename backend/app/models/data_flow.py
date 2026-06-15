import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class DataFlow(Base):
    __tablename__ = "data_flows"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    process_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("processes.id"))
    from_step_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("process_steps.id"))
    to_step_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("process_steps.id"))
    data_name: Mapped[str | None] = mapped_column(String(255))
    is_manual_transfer: Mapped[bool] = mapped_column(Boolean, default=True)
    is_duplicate_entry: Mapped[bool] = mapped_column(Boolean, default=False)
    transfer_method: Mapped[str | None] = mapped_column(String(100))  # copy_paste, email, verbal, api, automatic
    latency_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    error_risk: Mapped[str | None] = mapped_column(String(20))  # low, medium, high
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    process: Mapped["Process"] = relationship("Process", back_populates="data_flows")  # noqa: F821
    from_step: Mapped["ProcessStep | None"] = relationship("ProcessStep", foreign_keys=[from_step_id], back_populates="outgoing_flows")  # noqa: F821
    to_step: Mapped["ProcessStep | None"] = relationship("ProcessStep", foreign_keys=[to_step_id], back_populates="incoming_flows")  # noqa: F821


