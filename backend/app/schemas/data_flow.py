import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class DataFlowBase(BaseModel):
    from_step_id: uuid.UUID | None = None
    to_step_id: uuid.UUID | None = None
    data_name: str | None = None
    is_manual_transfer: bool = True
    is_duplicate_entry: bool = False
    transfer_method: str | None = None
    latency_hours: Decimal | None = None
    error_risk: str | None = None
    notes: str | None = None


class DataFlowCreate(DataFlowBase):
    process_id: uuid.UUID


class DataFlowUpdate(DataFlowBase):
    pass


class DataFlowOut(DataFlowBase):
    id: uuid.UUID
    process_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}
