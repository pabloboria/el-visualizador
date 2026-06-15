import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.revenue_leakage import RevenueLeakage
from app.models.user import User
from app.schemas.revenue_leakage import RevenueLeakageCreate, RevenueLeakageOut, RevenueLeakageUpdate

router = APIRouter(tags=["leakages"])


@router.get("/diagnostics/{diagnostic_id}/leakages", response_model=list[RevenueLeakageOut])
def list_leakages(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(RevenueLeakage).filter(RevenueLeakage.diagnostic_id == diagnostic_id).all()


@router.post("/diagnostics/{diagnostic_id}/leakages", response_model=RevenueLeakageOut, status_code=201)
def create_leakage(diagnostic_id: uuid.UUID, payload: RevenueLeakageCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    data = payload.model_dump()
    data["diagnostic_id"] = diagnostic_id
    if data.get("monthly_amount") and not data.get("annual_amount"):
        from decimal import Decimal
        data["annual_amount"] = Decimal(str(data["monthly_amount"])) * 12
    leakage = RevenueLeakage(**data)
    db.add(leakage)
    db.commit()
    db.refresh(leakage)
    return leakage


@router.put("/leakages/{leakage_id}", response_model=RevenueLeakageOut)
def update_leakage(leakage_id: uuid.UUID, payload: RevenueLeakageUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    leakage = db.query(RevenueLeakage).filter(RevenueLeakage.id == leakage_id).first()
    if not leakage:
        raise HTTPException(status_code=404, detail="Fuga no encontrada")
    data = payload.model_dump(exclude_none=True)
    for field, value in data.items():
        setattr(leakage, field, value)
    # Sincronizar annual_amount cuando cambia monthly_amount (y no se envía annual explícitamente)
    if "monthly_amount" in data and "annual_amount" not in data and leakage.monthly_amount:
        from decimal import Decimal
        leakage.annual_amount = Decimal(str(leakage.monthly_amount)) * 12
    db.commit()
    db.refresh(leakage)
    return leakage


@router.delete("/leakages/{leakage_id}", status_code=204)
def delete_leakage(leakage_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    leakage = db.query(RevenueLeakage).filter(RevenueLeakage.id == leakage_id).first()
    if not leakage:
        raise HTTPException(status_code=404, detail="Fuga no encontrada")
    db.delete(leakage)
    db.commit()
