import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class ProcessStepBase(BaseModel):
    step_order: int
    name: str
    description: str | None = None
    is_manual: bool = True
    is_decision_point: bool = False
    is_bottleneck: bool = False
    is_error_prone: bool = False
    is_single_point_of_failure: bool = False
    avg_duration_minutes: Decimal | None = None
    wait_time_minutes: Decimal | None = None
    input_data: dict | None = None
    output_data: dict | None = None
    to_be_is_manual: bool | None = None
    to_be_is_automated: bool = False
    to_be_is_eliminated: bool = False
    to_be_duration_minutes: Decimal | None = None
    to_be_description: str | None = None
    position_x: Decimal = Decimal("0")
    position_y: Decimal = Decimal("0")


class ProcessStepCreate(ProcessStepBase):
    process_id: uuid.UUID


class ProcessStepUpdate(ProcessStepBase):
    step_order: int | None = None
    name: str | None = None


class ProcessStepOut(ProcessStepBase):
    id: uuid.UUID
    process_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Respuesta enriquecida para el flujo visual ──────────────────────────────────

class StepPersonInline(BaseModel):
    id: uuid.UUID
    person_name: str | None
    person_role: str | None
    hourly_cost: Decimal | None
    hours_week_on_step: Decimal | None
    is_only_person: bool

    model_config = {"from_attributes": True}


class ApplicationInline(BaseModel):
    id: uuid.UUID
    name: str
    category: str | None
    icon_url: str | None
    color: str | None
    has_api: bool | None

    model_config = {"from_attributes": True}


class StepApplicationInline(BaseModel):
    id: uuid.UUID
    application_id: uuid.UUID
    usage_type: str | None
    duplicate_percentage: Decimal | None
    application: ApplicationInline | None
    data_entered: list | None = None

    model_config = {"from_attributes": True}


class ProcessStepRich(ProcessStepOut):
    """Paso con personas y apps incluidas — usado por el flujo visual."""
    persons: list[StepPersonInline] = []
    applications: list[StepApplicationInline] = []
