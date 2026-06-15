import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.process_step import ProcessStepOut, ProcessStepRich
from app.schemas.data_flow import DataFlowOut


class ProcessBase(BaseModel):
    name: str
    description: str | None = None
    engine: str | None = None
    layer: str | None = None
    process_type: str | None = None
    frequency: str | None = None
    volume_per_period: int | None = None
    total_hours_week: Decimal | None = None
    people_involved: int | None = None
    error_rate_monthly: Decimal | None = None
    avg_error_cost: Decimal | None = None
    avg_cycle_time_hours: Decimal | None = None
    target_hours_week: Decimal | None = None
    target_error_rate_monthly: Decimal | None = None
    target_cycle_time_hours: Decimal | None = None
    target_people_involved: int | None = None
    target_process_type: str | None = None
    customer_wait_days: Decimal | None = None
    customer_impact_description: str | None = None
    customer_abandonment_rate: Decimal | None = None
    customer_cost_per_abandonment: Decimal | None = None
    growth_bottleneck_at_percent: Decimal | None = None
    growth_extra_cost_description: str | None = None
    position_x: Decimal = Decimal("0")
    position_y: Decimal = Decimal("0")
    is_priority: bool = False
    priority_order: int | None = None


class ProcessCreate(ProcessBase):
    pass


class ProcessUpdate(ProcessBase):
    name: str | None = None


class ProcessOut(ProcessBase):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    annual_cost_hours: Decimal | None
    annual_cost_errors: Decimal | None
    annual_cost_opportunity: Decimal | None
    total_annual_cost: Decimal | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProcessFull(ProcessOut):
    steps: list[ProcessStepOut] = []


class ProcessFlowData(ProcessOut):
    """Datos completos para el flujo visual: pasos enriquecidos + flows."""
    steps: list[ProcessStepRich] = []
    data_flows: list[DataFlowOut] = []
