import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class CompanyBase(BaseModel):
    name: str
    sector: str | None = None
    employees_count: int | None = None
    annual_revenue: Decimal | None = None
    location: str | None = None
    website: str | None = None
    contact_name: str | None = None
    contact_role: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    notes: str | None = None
    logo_url: str | None = None
    primary_color: str | None = None
    accent_color: str | None = None


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(CompanyBase):
    name: str | None = None


class CompanyOut(CompanyBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
