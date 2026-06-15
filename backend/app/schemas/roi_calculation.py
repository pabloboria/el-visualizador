import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, field_validator

_NON_NEGATIVE_FIELDS = (
    "hours_saved_week", "hourly_cost_profile", "errors_reduced_monthly",
    "avg_error_cost", "opportunities_recovered_monthly", "avg_opportunity_value",
    "productive_hours_freed_week", "value_per_freed_hour", "annual_leakage_recovered",
    "investment_amount", "monthly_operational_cost",
)


class ROICalculationBase(BaseModel):
    hours_saved_week: Decimal | None = None
    hourly_cost_profile: Decimal | None = None
    annual_hours_saving: Decimal | None = None
    annual_cost_saving: Decimal | None = None
    errors_reduced_monthly: Decimal | None = None
    avg_error_cost: Decimal | None = None
    annual_error_saving: Decimal | None = None
    opportunities_recovered_monthly: Decimal | None = None
    avg_opportunity_value: Decimal | None = None
    annual_opportunity_value: Decimal | None = None
    productive_hours_freed_week: Decimal | None = None
    value_per_freed_hour: Decimal | None = None
    annual_revenue_uplift: Decimal | None = None
    annual_leakage_recovered: Decimal | None = None
    total_annual_savings: Decimal | None = None
    total_annual_value: Decimal | None = None
    investment_amount: Decimal | None = None
    monthly_operational_cost: Decimal | None = None
    payback_months: Decimal | None = None
    roi_year1_percent: Decimal | None = None

    @field_validator(*_NON_NEGATIVE_FIELDS)
    @classmethod
    def must_be_non_negative(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v < 0:
            raise ValueError("El valor no puede ser negativo")
        return v


class ROICalculationCreate(ROICalculationBase):
    opportunity_id: uuid.UUID


class ROICalculationUpdate(ROICalculationBase):
    pass


class ROICalculationOut(ROICalculationBase):
    id: uuid.UUID
    opportunity_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
