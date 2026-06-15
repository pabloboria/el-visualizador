import uuid

from sqlalchemy import ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from decimal import Decimal


class StepApplication(Base):
    __tablename__ = "step_applications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    step_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("process_steps.id"))
    application_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("applications.id"))
    usage_type: Mapped[str | None] = mapped_column(String(50))  # input, output, both, manual_entry
    data_entered: Mapped[list | None] = mapped_column(JSONB)
    duplicate_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    notes: Mapped[str | None] = mapped_column(Text)

    step: Mapped["ProcessStep"] = relationship("ProcessStep", back_populates="applications")  # noqa: F821
    application: Mapped["Application"] = relationship("Application", back_populates="step_applications")  # noqa: F821
