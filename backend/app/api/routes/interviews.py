import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.interview import Interview
from app.models.user import User
from app.schemas.interview import InterviewCreate, InterviewOut, InterviewUpdate

router = APIRouter(tags=["interviews"])


@router.get("/diagnostics/{diagnostic_id}/interviews", response_model=list[InterviewOut])
def list_interviews(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Interview).filter(Interview.diagnostic_id == diagnostic_id).all()


@router.post("/diagnostics/{diagnostic_id}/interviews", response_model=InterviewOut, status_code=201)
def create_interview(diagnostic_id: uuid.UUID, payload: InterviewCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    interview = Interview(**payload.model_dump(), diagnostic_id=diagnostic_id)
    db.add(interview)
    db.commit()
    db.refresh(interview)
    return interview


@router.get("/interviews/{interview_id}", response_model=InterviewOut)
def get_interview(interview_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Entrevista no encontrada")
    return interview


@router.put("/interviews/{interview_id}", response_model=InterviewOut)
def update_interview(interview_id: uuid.UUID, payload: InterviewUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Entrevista no encontrada")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(interview, field, value)
    db.commit()
    db.refresh(interview)
    return interview


@router.delete("/interviews/{interview_id}", status_code=204)
def delete_interview(interview_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if interview:
        db.delete(interview)
        db.commit()
