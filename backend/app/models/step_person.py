import uuid
from decimal import Decimal

from sqlalchemy import Boolean, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class StepPerson(Base):
    __tablename__ = "step_persons"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    step_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("process_steps.id"))
    person_role: Mapped[str | None] = mapped_column(String(100))
    person_name: Mapped[str | None] = mapped_column(String(255))
    hourly_cost: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    hours_week_on_step: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    is_only_person: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text)

    step: Mapped["ProcessStep"] = relationship("ProcessStep", back_populates="persons")  # noqa: F821
