import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.process_overlap import ProcessOverlap
from app.models.user import User
from app.schemas.process_overlap import ProcessOverlapCreate, ProcessOverlapOut, ProcessOverlapUpdate

router = APIRouter(tags=["overlaps"])


@router.get("/diagnostics/{diagnostic_id}/overlaps", response_model=list[ProcessOverlapOut])
def list_overlaps(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(ProcessOverlap).filter(ProcessOverlap.diagnostic_id == diagnostic_id).all()


@router.post("/diagnostics/{diagnostic_id}/overlaps", response_model=ProcessOverlapOut, status_code=201)
def create_overlap(diagnostic_id: uuid.UUID, payload: ProcessOverlapCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    data = payload.model_dump()
    data["diagnostic_id"] = diagnostic_id
    overlap = ProcessOverlap(**data)
    db.add(overlap)
    db.commit()
    db.refresh(overlap)
    return overlap


@router.put("/overlaps/{overlap_id}", response_model=ProcessOverlapOut)
def update_overlap(overlap_id: uuid.UUID, payload: ProcessOverlapUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    overlap = db.query(ProcessOverlap).filter(ProcessOverlap.id == overlap_id).first()
    if not overlap:
        raise HTTPException(status_code=404, detail="Solapamiento no encontrado")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(overlap, field, value)
    db.commit()
    db.refresh(overlap)
    return overlap


@router.delete("/overlaps/{overlap_id}", status_code=204)
def delete_overlap(overlap_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    overlap = db.query(ProcessOverlap).filter(ProcessOverlap.id == overlap_id).first()
    if overlap:
        db.delete(overlap)
        db.commit()
