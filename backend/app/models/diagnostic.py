import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Numeric, String, Text, func, JSON
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Diagnostic(Base):
    __tablename__ = "diagnostics"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("companies.id"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="draft")  # draft, in_progress, completed, presented

    executive_summary: Mapped[str | None] = mapped_column(Text)
    total_inefficiency_cost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    total_savings_potential: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    total_revenue_leakage: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    opening_hook: Mapped[str | None] = mapped_column(Text)
    mandate_description: Mapped[str | None] = mapped_column(Text)

    presentation_steps: Mapped[dict | None] = mapped_column(JSONB)

    ai_insights: Mapped[dict | None] = mapped_column(JSONB)
    insights_generated_at: Mapped[datetime | None] = mapped_column(DateTime)

    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    company: Mapped["Company"] = relationship("Company", back_populates="diagnostics")  # noqa: F821
    interviews: Mapped[list["Interview"]] = relationship("Interview", back_populates="diagnostic")  # noqa: F821
    processes: Mapped[list["Process"]] = relationship("Process", back_populates="diagnostic")  # noqa: F821
    opportunities: Mapped[list["Opportunity"]] = relationship("Opportunity", back_populates="diagnostic")  # noqa: F821
    revenue_leakages: Mapped[list["RevenueLeakage"]] = relationship("RevenueLeakage", back_populates="diagnostic")  # noqa: F821
    process_overlaps: Mapped[list["ProcessOverlap"]] = relationship("ProcessOverlap", back_populates="diagnostic")  # noqa: F821
    ops_canvas: Mapped["OpsCanvas | None"] = relationship("OpsCanvas", back_populates="diagnostic", uselist=False)  # noqa: F821
    applications: Mapped[list["Application"]] = relationship("Application", back_populates="diagnostic")  # noqa: F821
