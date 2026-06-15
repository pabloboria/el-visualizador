import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.process import Process
from app.models.process_step import ProcessStep
from app.models.step_person import StepPerson
from app.models.step_application import StepApplication
from app.models.user import User
from app.schemas.process_step import ProcessStepCreate, ProcessStepOut, ProcessStepUpdate
from app.schemas.step_person import StepPersonCreate, StepPersonOut, StepPersonUpdate
from app.schemas.step_application import StepApplicationCreate, StepApplicationOut, StepApplicationUpdate

router = APIRouter(tags=["steps"])


# ── Pasos ──────────────────────────────────────────────────────────────────────

@router.get("/processes/{process_id}/steps", response_model=list[ProcessStepOut])
def list_steps(process_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(ProcessStep).filter(ProcessStep.process_id == process_id).order_by(ProcessStep.step_order).all()


@router.post("/processes/{process_id}/steps", response_model=ProcessStepOut, status_code=201)
def create_step(process_id: uuid.UUID, payload: ProcessStepCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    data = payload.model_dump()
    data["process_id"] = process_id
    step = ProcessStep(**data)
    db.add(step)
    db.commit()
    db.refresh(step)
    return step


@router.put("/processes/{process_id}/steps/reorder")
def reorder_steps(process_id: uuid.UUID, order: list[uuid.UUID], db: Session = Depends(get_db), _: User = Depends(require_admin)):
    for i, step_id in enumerate(order):
        db.query(ProcessStep).filter(ProcessStep.id == step_id, ProcessStep.process_id == process_id).update({"step_order": i + 1})
    db.commit()
    return {"ok": True}


@router.put("/steps/{step_id}", response_model=ProcessStepOut)
def update_step(step_id: uuid.UUID, payload: ProcessStepUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    step = db.query(ProcessStep).filter(ProcessStep.id == step_id).first()
    if not step:
        raise HTTPException(status_code=404, detail="Paso no encontrado")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(step, field, value)
    db.commit()
    db.refresh(step)
    return step


@router.delete("/steps/{step_id}", status_code=204)
def delete_step(step_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    step = db.query(ProcessStep).filter(ProcessStep.id == step_id).first()
    if not step:
        raise HTTPException(status_code=404, detail="Paso no encontrado")
    db.delete(step)
    db.commit()


# ── Personas por paso ──────────────────────────────────────────────────────────

@router.get("/steps/{step_id}/persons", response_model=list[StepPersonOut])
def list_persons(step_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(StepPerson).filter(StepPerson.step_id == step_id).all()


@router.post("/steps/{step_id}/persons", response_model=StepPersonOut, status_code=201)
def create_person(step_id: uuid.UUID, payload: StepPersonCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    data = payload.model_dump()
    data["step_id"] = step_id
    person = StepPerson(**data)
    db.add(person)
    db.commit()
    db.refresh(person)
    return person


@router.put("/persons/{person_id}", response_model=StepPersonOut)
def update_person(person_id: uuid.UUID, payload: StepPersonUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    person = db.query(StepPerson).filter(StepPerson.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Persona no encontrada")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(person, field, value)
    db.commit()
    db.refresh(person)
    return person


@router.delete("/persons/{person_id}", status_code=204)
def delete_person(person_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    person = db.query(StepPerson).filter(StepPerson.id == person_id).first()
    if person:
        db.delete(person)
        db.commit()


# ── Aplicaciones por paso ──────────────────────────────────────────────────────

@router.get("/steps/{step_id}/applications", response_model=list[StepApplicationOut])
def list_step_apps(step_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(StepApplication).filter(StepApplication.step_id == step_id).all()


@router.post("/steps/{step_id}/applications", response_model=StepApplicationOut, status_code=201)
def add_step_app(step_id: uuid.UUID, payload: StepApplicationCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    sa = StepApplication(**payload.model_dump(), step_id=step_id)
    db.add(sa)
    db.commit()
    db.refresh(sa)
    return sa


@router.put("/step-applications/{sa_id}", response_model=StepApplicationOut)
def update_step_app(sa_id: uuid.UUID, payload: StepApplicationUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    sa = db.query(StepApplication).filter(StepApplication.id == sa_id).first()
    if not sa:
        raise HTTPException(status_code=404, detail="StepApplication no encontrada")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(sa, field, value)
    db.commit()
    db.refresh(sa)
    return sa


@router.delete("/step-applications/{sa_id}", status_code=204)
def delete_step_app(sa_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    sa = db.query(StepApplication).filter(StepApplication.id == sa_id).first()
    if sa:
        db.delete(sa)
        db.commit()
