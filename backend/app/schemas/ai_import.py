from __future__ import annotations
from decimal import Decimal
from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


def _to_int(v):
    """Coerce float to int (rounds). Returns None if v is None."""
    if v is None:
        return None
    if isinstance(v, float):
        return round(v)
    return v


# ── Step-level extraction ──────────────────────────────────────────────────────

class AIExtractedStepPerson(BaseModel):
    person_name: str | None = None
    person_role: str | None = None
    hourly_cost: Decimal | None = None
    hours_week_on_step: Decimal | None = None
    is_only_person: bool = False


class AIExtractedStep(BaseModel):
    step_order: int
    name: str
    description: str | None = None
    is_manual: bool = True
    is_bottleneck: bool = False
    is_error_prone: bool = False
    is_decision_point: bool = False
    is_single_point_of_failure: bool = False
    avg_duration_minutes: Decimal | None = None
    wait_time_minutes: Decimal | None = None
    to_be_is_automated: bool = False
    to_be_is_eliminated: bool = False
    to_be_duration_minutes: Decimal | None = None
    to_be_description: str | None = None
    confidence: Literal["high", "medium", "low"] = "medium"
    persons: list[AIExtractedStepPerson] = []

    @field_validator('step_order', mode='before')
    @classmethod
    def coerce_step_order(cls, v): return _to_int(v)


# ── DataFlow-level extraction (step refs by index) ─────────────────────────────

class AIExtractedDataFlow(BaseModel):
    from_step_index: int | None = None   # 0-based index into parent process steps list
    to_step_index: int | None = None
    data_name: str | None = None
    is_manual_transfer: bool = True
    is_duplicate_entry: bool = False
    transfer_method: Literal["copy_paste", "email", "verbal", "api", "automatic"] | None = None
    latency_hours: Decimal | None = None
    error_risk: Literal["low", "medium", "high"] | None = None
    confidence: Literal["high", "medium", "low"] = "medium"

    @field_validator('from_step_index', 'to_step_index', mode='before')
    @classmethod
    def coerce_indices(cls, v): return _to_int(v)


# ── Process-level extraction ───────────────────────────────────────────────────

class AIExtractedProcess(BaseModel):
    name: str
    description: str | None = None
    engine: Literal["captacion", "entrega", "soporte"] | None = None
    layer: Literal["external", "intermediate", "core"] | None = None
    process_type: Literal["manual", "semi_automated", "automated"] | None = None
    total_hours_week: Decimal | None = None
    people_involved: int | None = None
    error_rate_monthly: Decimal | None = None
    avg_error_cost: Decimal | None = None
    avg_cycle_time_hours: Decimal | None = None
    frequency: str | None = None
    volume_per_period: int | None = None
    customer_wait_days: Decimal | None = None
    customer_abandonment_rate: Decimal | None = None
    customer_cost_per_abandonment: Decimal | None = None
    customer_impact_description: str | None = None
    growth_bottleneck_at_percent: Decimal | None = None
    target_hours_week: Decimal | None = None
    target_error_rate_monthly: Decimal | None = None
    target_cycle_time_hours: Decimal | None = None
    target_people_involved: int | None = None
    target_process_type: Literal["manual", "semi_automated", "automated"] | None = None
    confidence: Literal["high", "medium", "low"] = "medium"
    steps: list[AIExtractedStep] = []
    data_flows: list[AIExtractedDataFlow] = []

    @field_validator('people_involved', 'volume_per_period', 'target_people_involved', mode='before')
    @classmethod
    def coerce_ints(cls, v): return _to_int(v)


# ── Application extraction ─────────────────────────────────────────────────────

class AIExtractedApplication(BaseModel):
    name: str
    category: Literal["erp", "crm", "communication", "spreadsheet", "custom", "paper"] | None = None
    is_core: bool = False
    has_api: bool | None = None
    monthly_cost: Decimal | None = None
    confidence: Literal["high", "medium", "low"] = "medium"


# ── Opportunity extraction ─────────────────────────────────────────────────────

class AIExtractedOpportunity(BaseModel):
    name: str
    description: str | None = None
    opportunity_type: Literal["quick_win", "strategic", "nice_to_have"] | None = None
    engine: str | None = None
    layer: str | None = None
    impact_score: int | None = Field(None, ge=1, le=10)
    effort_score: int | None = Field(None, ge=1, le=10)
    estimated_weeks: int | None = None
    process_name: str | None = None
    confidence: Literal["high", "medium", "low"] = "medium"
    # ROI fields — populated when the transcript mentions investment/savings figures
    investment_amount: Decimal | None = None
    monthly_operational_cost: Decimal | None = None
    annual_cost_saving: Decimal | None = None
    annual_revenue_uplift: Decimal | None = None
    annual_leakage_recovered: Decimal | None = None
    payback_months: Decimal | None = None
    evidence_quotes: list[str] = []

    @field_validator('impact_score', 'effort_score', 'estimated_weeks', mode='before')
    @classmethod
    def coerce_ints(cls, v): return _to_int(v)


# ── Revenue Leakage extraction ─────────────────────────────────────────────────

class AIExtractedLeakage(BaseModel):
    name: str
    category: Literal[
        "unbilled_hours", "lost_leads", "lost_renewals",
        "uncollected", "unbilled_services", "uncontrolled_discounts"
    ] | None = None
    description: str | None = None
    monthly_amount: Decimal | None = None
    evidence: str | None = None
    is_recoverable: bool = True
    recovery_percentage: Decimal | None = None
    confidence: Literal["high", "medium", "low"] = "medium"


# ── Interview extraction ───────────────────────────────────────────────────────

class AIExtractedInterview(BaseModel):
    interviewee_name: str
    interviewee_role: str | None = None
    interviewee_department: str | None = None
    interview_type: Literal["executive", "operative", "validation"] | None = None
    duration_minutes: int | None = None
    data_credibility: Literal["high", "medium", "low"] | None = None
    pain_points: list[Any] = []
    workflow_observations: str | None = None
    key_quotes: list[str] = []
    raw_notes: str | None = None
    confidence: Literal["high", "medium", "low"] = "medium"

    @field_validator('duration_minutes', mode='before')
    @classmethod
    def coerce_ints(cls, v): return _to_int(v)


# ── Top-level extraction result ────────────────────────────────────────────────

class AIExtractionResult(BaseModel):
    """Response from /extract endpoint — pure preview, nothing written to DB."""
    processes: list[AIExtractedProcess] = []
    applications: list[AIExtractedApplication] = []
    opportunities: list[AIExtractedOpportunity] = []
    leakages: list[AIExtractedLeakage] = []
    interviews: list[AIExtractedInterview] = []
    extraction_notes: str | None = None


# ── Confirm payload ────────────────────────────────────────────────────────────

class AIImportConfirmPayload(BaseModel):
    """What the frontend sends after the user reviews/edits the wizard."""
    processes: list[AIExtractedProcess] = []
    applications: list[AIExtractedApplication] = []
    opportunities: list[AIExtractedOpportunity] = []
    leakages: list[AIExtractedLeakage] = []
    interviews: list[AIExtractedInterview] = []


# ── Confirm response ───────────────────────────────────────────────────────────

class AIImportConfirmResult(BaseModel):
    processes_created: int = 0
    steps_created: int = 0
    data_flows_created: int = 0
    persons_created: int = 0
    applications_created: int = 0
    opportunities_created: int = 0
    leakages_created: int = 0
    interviews_created: int = 0
