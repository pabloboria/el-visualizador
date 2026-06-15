import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class ApplicationBase(BaseModel):
    name: str
    category: str | None = None
    is_core: bool = False
    has_api: bool | None = None
    monthly_cost: Decimal | None = None
    notes: str | None = None
    icon_url: str | None = None
    color: str | None = None


class ApplicationCreate(ApplicationBase):
    diagnostic_id: uuid.UUID


class ApplicationUpdate(ApplicationBase):
    name: str | None = None


class ApplicationOut(ApplicationBase):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}
