import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel


class DiagnosticBase(BaseModel):
    name: str
    status: str = "draft"
    executive_summary: str | None = None
    total_inefficiency_cost: Decimal | None = None
    total_savings_potential: Decimal | None = None
    total_revenue_leakage: Decimal | None = None
    opening_hook: str | None = None
    mandate_description: str | None = None
    presentation_steps: list | None = None
    start_date: date | None = None
    end_date: date | None = None


class DiagnosticCreate(DiagnosticBase):
    company_id: uuid.UUID


class DiagnosticUpdate(DiagnosticBase):
    name: str | None = None


class DiagnosticOut(DiagnosticBase):
    id: uuid.UUID
    company_id: uuid.UUID
    created_by: uuid.UUID | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DiagnosticSummary(BaseModel):
    diagnostic_id: uuid.UUID
    company_name: str
    total_inefficiency_cost: Decimal
    total_savings_potential: Decimal
    total_revenue_leakage: Decimal
    processes_count: int
    hours_week_manual: Decimal
    opportunities_count: int
    global_dup_percent: Decimal | None
    has_uncomputed_roi: bool = False  # True si hay oportunidades sin ROI calculado
    spof_steps_count: int = 0
