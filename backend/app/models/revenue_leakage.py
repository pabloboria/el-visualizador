import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class RevenueLeakage(Base):
    __tablename__ = "revenue_leakages"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("diagnostics.id"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str | None] = mapped_column(String(100))  # unbilled_hours, lost_leads, lost_renewals, uncollected, unbilled_services, uncontrolled_discounts
    description: Mapped[str | None] = mapped_column(Text)
    monthly_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    annual_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    evidence: Mapped[str | None] = mapped_column(Text)
    is_recoverable: Mapped[bool] = mapped_column(Boolean, default=True)
    recovery_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    diagnostic: Mapped["Diagnostic"] = relationship("Diagnostic", back_populates="revenue_leakages")  # noqa: F821
