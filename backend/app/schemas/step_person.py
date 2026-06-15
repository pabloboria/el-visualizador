import uuid
from decimal import Decimal

from pydantic import BaseModel, field_validator


class StepPersonBase(BaseModel):
    person_role: str | None = None
    person_name: str | None = None
    hourly_cost: Decimal | None = None
    hours_week_on_step: Decimal | None = None
    is_only_person: bool = False
    notes: str | None = None

    @field_validator("hourly_cost", "hours_week_on_step")
    @classmethod
    def must_be_non_negative(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v < 0:
            raise ValueError("El valor no puede ser negativo")
        return v


class StepPersonCreate(StepPersonBase):
    step_id: uuid.UUID


class StepPersonUpdate(StepPersonBase):
    pass


class StepPersonOut(StepPersonBase):
    id: uuid.UUID
    step_id: uuid.UUID

    model_config = {"from_attributes": True}
