import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class OpportunityBase(BaseModel):
    name: str
    description: str | None = None
    opportunity_type: str | None = None
    engine: str | None = None
    layer: str | None = None
    impact_score: int | None = Field(None, ge=1, le=10)
    effort_score: int | None = Field(None, ge=1, le=10)
    estimated_weeks: int | None = None
    status: str = "identified"
    priority_order: int | None = None
    evidence_quotes: list[str] | None = None
    process_id: uuid.UUID | None = None


class OpportunityCreate(OpportunityBase):
    diagnostic_id: uuid.UUID


class OpportunityUpdate(OpportunityBase):
    name: str | None = None


class OpportunityOut(OpportunityBase):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
