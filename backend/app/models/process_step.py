import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ProcessStep(Base):
    __tablename__ = "process_steps"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    process_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("processes.id"))
    step_order: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    # Flags AS-IS
    is_manual: Mapped[bool] = mapped_column(Boolean, default=True)
    is_decision_point: Mapped[bool] = mapped_column(Boolean, default=False)
    is_bottleneck: Mapped[bool] = mapped_column(Boolean, default=False)
    is_error_prone: Mapped[bool] = mapped_column(Boolean, default=False)
    is_single_point_of_failure: Mapped[bool] = mapped_column(Boolean, default=False)

    # Tiempo
    avg_duration_minutes: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    wait_time_minutes: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))

    # Datos
    input_data: Mapped[dict | None] = mapped_column(JSONB)
    output_data: Mapped[dict | None] = mapped_column(JSONB)

    # TO-BE
    to_be_is_manual: Mapped[bool | None] = mapped_column(Boolean)
    to_be_is_automated: Mapped[bool] = mapped_column(Boolean, default=False)
    to_be_is_eliminated: Mapped[bool] = mapped_column(Boolean, default=False)
    to_be_duration_minutes: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    to_be_description: Mapped[str | None] = mapped_column(Text)

    # Visual
    position_x: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=0)
    position_y: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    process: Mapped["Process"] = relationship("Process", back_populates="steps")  # noqa: F821
    applications: Mapped[list["StepApplication"]] = relationship("StepApplication", back_populates="step")  # noqa: F821
    persons: Mapped[list["StepPerson"]] = relationship("StepPerson", back_populates="step")  # noqa: F821
    outgoing_flows: Mapped[list["DataFlow"]] = relationship("DataFlow", foreign_keys="DataFlow.from_step_id", back_populates="from_step")  # noqa: F821
    incoming_flows: Mapped[list["DataFlow"]] = relationship("DataFlow", foreign_keys="DataFlow.to_step_id", back_populates="to_step")  # noqa: F821
