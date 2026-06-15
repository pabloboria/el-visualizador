import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class ProcessOverlapBase(BaseModel):
    process_a_id: uuid.UUID
    process_b_id: uuid.UUID
    step_a_id: uuid.UUID | None = None
    step_b_id: uuid.UUID | None = None
    overlap_type: str | None = None
    description: str | None = None
    combined_hours_week: Decimal | None = None
    combined_annual_cost: Decimal | None = None


class ProcessOverlapCreate(ProcessOverlapBase):
    diagnostic_id: uuid.UUID


class ProcessOverlapUpdate(ProcessOverlapBase):
    process_a_id: uuid.UUID | None = None
    process_b_id: uuid.UUID | None = None


class ProcessOverlapOut(ProcessOverlapBase):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}
