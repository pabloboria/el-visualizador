import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.opportunity import Opportunity
from app.models.roi_calculation import ROICalculation
from app.models.user import User
from app.schemas.opportunity import OpportunityCreate, OpportunityOut, OpportunityUpdate
from app.schemas.roi_calculation import ROICalculationCreate, ROICalculationOut, ROICalculationUpdate
from app.services.roi_engine import calculate_roi, simulate_opportunities

router = APIRouter(tags=["opportunities"])


@router.get("/diagnostics/{diagnostic_id}/opportunities", response_model=list[OpportunityOut])
def list_opportunities(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Opportunity).filter(Opportunity.diagnostic_id == diagnostic_id).order_by(Opportunity.priority_order).all()


@router.post("/diagnostics/{diagnostic_id}/opportunities", response_model=OpportunityOut, status_code=201)
def create_opportunity(diagnostic_id: uuid.UUID, payload: OpportunityCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    data = payload.model_dump()
    data["diagnostic_id"] = diagnostic_id
    opp = Opportunity(**data)
    db.add(opp)
    db.commit()
    db.refresh(opp)
    return opp


@router.get("/opportunities/{opp_id}", response_model=OpportunityOut)
def get_opportunity(opp_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
    if not opp:
        raise HTTPException(status_code=404, detail="Oportunidad no encontrada")
    return opp


@router.put("/opportunities/{opp_id}", response_model=OpportunityOut)
def update_opportunity(opp_id: uuid.UUID, payload: OpportunityUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
    if not opp:
        raise HTTPException(status_code=404, detail="Oportunidad no encontrada")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(opp, field, value)
    db.commit()
    db.refresh(opp)
    return opp


@router.get("/opportunities/{opp_id}/roi", response_model=ROICalculationOut)
def get_roi(opp_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    roi = db.query(ROICalculation).filter(ROICalculation.opportunity_id == opp_id).first()
    if not roi:
        raise HTTPException(status_code=404, detail="ROI no configurado para esta oportunidad")
    return roi


@router.put("/opportunities/{opp_id}/roi", response_model=ROICalculationOut)
def upsert_roi(opp_id: uuid.UUID, payload: ROICalculationUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    roi = db.query(ROICalculation).filter(ROICalculation.opportunity_id == opp_id).first()
    if roi:
        for field, value in payload.model_dump(exclude_none=True).items():
            setattr(roi, field, value)
    else:
        roi = ROICalculation(opportunity_id=opp_id, **payload.model_dump())
        db.add(roi)
    roi = calculate_roi(roi)
    db.commit()
    db.refresh(roi)
    return roi


@router.post("/diagnostics/{diagnostic_id}/simulate")
def simulate(
    diagnostic_id: uuid.UUID,
    body: dict,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    active_ids = [uuid.UUID(i) for i in body.get("active_opportunities", [])]
    growth = float(body.get("growth_percent", 0))
    return simulate_opportunities(db, diagnostic_id, active_ids, growth)
