import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Process(Base):
    __tablename__ = "processes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("diagnostics.id"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    engine: Mapped[str | None] = mapped_column(String(50))   # captacion, entrega, soporte
    layer: Mapped[str | None] = mapped_column(String(50))    # external, intermediate, core
    process_type: Mapped[str | None] = mapped_column(String(50))  # manual, semi_automated, automated

    # Métricas AS-IS
    frequency: Mapped[str | None] = mapped_column(String(50))
    volume_per_period: Mapped[int | None] = mapped_column(Integer)
    total_hours_week: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    people_involved: Mapped[int | None] = mapped_column(Integer)
    error_rate_monthly: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    avg_error_cost: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    avg_cycle_time_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))

    # Métricas TO-BE
    target_hours_week: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    target_error_rate_monthly: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    target_cycle_time_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    target_people_involved: Mapped[int | None] = mapped_column(Integer)
    target_process_type: Mapped[str | None] = mapped_column(String(50))

    # Costes calculados (backend)
    annual_cost_hours: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    annual_cost_errors: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    annual_cost_opportunity: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    total_annual_cost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Customer Experience Mirror
    customer_wait_days: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    customer_impact_description: Mapped[str | None] = mapped_column(Text)
    customer_abandonment_rate: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    customer_cost_per_abandonment: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))

    # Escalabilidad
    growth_bottleneck_at_percent: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    growth_extra_cost_description: Mapped[str | None] = mapped_column(Text)

    # Visual
    position_x: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=0)
    position_y: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=0)
    is_priority: Mapped[bool] = mapped_column(Boolean, default=False)
    priority_order: Mapped[int | None] = mapped_column(Integer)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    diagnostic: Mapped["Diagnostic"] = relationship("Diagnostic", back_populates="processes")  # noqa: F821
    steps: Mapped[list["ProcessStep"]] = relationship("ProcessStep", back_populates="process", order_by="ProcessStep.step_order")  # noqa: F821
    data_flows: Mapped[list["DataFlow"]] = relationship("DataFlow", back_populates="process")  # noqa: F821
    opportunities: Mapped[list["Opportunity"]] = relationship("Opportunity", back_populates="process")  # noqa: F821
