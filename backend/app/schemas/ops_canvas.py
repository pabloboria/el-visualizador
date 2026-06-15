import uuid
from datetime import datetime

from pydantic import BaseModel


class OpsCanvasUpdate(BaseModel):
    captacion_steps: list | None = None
    entrega_steps: list | None = None
    soporte_steps: list | None = None
    notes: str | None = None


class OpsCanvasOut(OpsCanvasUpdate):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
