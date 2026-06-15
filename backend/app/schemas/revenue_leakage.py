import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, field_validator, model_validator


class RevenueLeakageBase(BaseModel):
    name: str
    category: str | None = None
    description: str | None = None
    monthly_amount: Decimal | None = None
    annual_amount: Decimal | None = None
    evidence: str | None = None
    is_recoverable: bool = True
    recovery_percentage: Decimal | None = None

    @field_validator("monthly_amount", "annual_amount")
    @classmethod
    def must_be_non_negative(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v < 0:
            raise ValueError("El importe no puede ser negativo")
        return v

    @field_validator("recovery_percentage")
    @classmethod
    def must_be_valid_percentage(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and not (Decimal("0") <= v <= Decimal("100")):
            raise ValueError("recovery_percentage debe estar entre 0 y 100")
        return v

    @model_validator(mode="after")
    def compute_annual(self) -> "RevenueLeakageBase":
        if self.monthly_amount is not None and self.annual_amount is None:
            self.annual_amount = self.monthly_amount * 12
        return self


class RevenueLeakageCreate(RevenueLeakageBase):
    diagnostic_id: uuid.UUID


class RevenueLeakageUpdate(RevenueLeakageBase):
    name: str | None = None


class RevenueLeakageOut(RevenueLeakageBase):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}
