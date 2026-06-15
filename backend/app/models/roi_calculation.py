import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ROICalculation(Base):
    __tablename__ = "roi_calculations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("opportunities.id"), unique=True)

    # Ahorro directo
    hours_saved_week: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    hourly_cost_profile: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    annual_hours_saving: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    annual_cost_saving: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Errores
    errors_reduced_monthly: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    avg_error_cost: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    annual_error_saving: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Oportunidades recuperadas
    opportunities_recovered_monthly: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    avg_opportunity_value: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    annual_opportunity_value: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Revenue Uplift
    productive_hours_freed_week: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    value_per_freed_hour: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    annual_revenue_uplift: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Revenue Leakage recuperado
    annual_leakage_recovered: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Totales
    total_annual_savings: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    total_annual_value: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    # Inversión
    investment_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    monthly_operational_cost: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    payback_months: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    roi_year1_percent: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    opportunity: Mapped["Opportunity"] = relationship("Opportunity", back_populates="roi_calculation")  # noqa: F821
