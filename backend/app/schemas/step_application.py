import uuid
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.application import ApplicationOut


class StepApplicationCreate(BaseModel):
    step_id: uuid.UUID
    application_id: uuid.UUID
    usage_type: str | None = None
    data_entered: list | None = None
    duplicate_percentage: Decimal | None = None
    notes: str | None = None


class StepApplicationUpdate(BaseModel):
    usage_type: str | None = None
    data_entered: list | None = None
    duplicate_percentage: Decimal | None = None
    notes: str | None = None


class StepApplicationOut(StepApplicationCreate):
    id: uuid.UUID
    application: ApplicationOut | None = None

    model_config = {"from_attributes": True}
