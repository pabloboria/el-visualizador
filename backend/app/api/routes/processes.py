import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_db, get_current_user, require_admin
from app.models.diagnostic import Diagnostic
from app.models.process import Process
from app.models.user import User
from app.schemas.process import ProcessCreate, ProcessFull, ProcessFlowData, ProcessOut, ProcessUpdate
from app.models.process_step import ProcessStep
from app.models.step_person import StepPerson
from app.models.step_application import StepApplication
from app.services.roi_engine import calculate_process_costs

router = APIRouter(tags=["processes"])


def _get_diagnostic_checked(diagnostic_id, db, current_user):
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    if current_user.role == "client" and diag.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    return diag


@router.get("/diagnostics/{diagnostic_id}/processes", response_model=list[ProcessOut])
def list_processes(
    diagnostic_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_diagnostic_checked(diagnostic_id, db, current_user)
    return db.query(Process).filter(Process.diagnostic_id == diagnostic_id).order_by(Process.priority_order).all()


@router.post("/diagnostics/{diagnostic_id}/processes", response_model=ProcessOut, status_code=status.HTTP_201_CREATED)
def create_process(
    diagnostic_id: uuid.UUID,
    payload: ProcessCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    process = Process(**payload.model_dump(), diagnostic_id=diagnostic_id)
    costs = calculate_process_costs(process)
    for k, v in costs.items():
        setattr(process, k, v)
    db.add(process)
    db.commit()
    db.refresh(process)
    return process


@router.get("/processes/{process_id}", response_model=ProcessOut)
def get_process(process_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    process = db.query(Process).filter(Process.id == process_id).first()
    if not process:
        raise HTTPException(status_code=404, detail="Proceso no encontrado")
    _get_diagnostic_checked(process.diagnostic_id, db, current_user)
    return process


@router.get("/processes/{process_id}/full", response_model=ProcessFlowData)
def get_process_full(process_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Devuelve el proceso con pasos enriquecidos (personas + apps) y data_flows.
    Usado por el flujo visual React Flow.
    """
    process = (
        db.query(Process)
        .options(
            joinedload(Process.steps).joinedload(ProcessStep.persons),
            joinedload(Process.steps).joinedload(ProcessStep.applications).joinedload(StepApplication.application),
            joinedload(Process.data_flows),
        )
        .filter(Process.id == process_id)
        .first()
    )
    if not process:
        raise HTTPException(status_code=404, detail="Proceso no encontrado")
    _get_diagnostic_checked(process.diagnostic_id, db, current_user)
    # Recalcular costes con los datos reales de personas (ya cargados via joinedload)
    costs = calculate_process_costs(process, steps=process.steps)
    for k, v in costs.items():
        setattr(process, k, v)
    db.commit()
    return process


@router.put("/processes/{process_id}", response_model=ProcessOut)
def update_process(
    process_id: uuid.UUID,
    payload: ProcessUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    process = (
        db.query(Process)
        .options(
            joinedload(Process.steps).joinedload(ProcessStep.persons),
        )
        .filter(Process.id == process_id)
        .first()
    )
    if not process:
        raise HTTPException(status_code=404, detail="Proceso no encontrado")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(process, field, value)
    costs = calculate_process_costs(process, steps=process.steps)
    for k, v in costs.items():
        setattr(process, k, v)
    db.commit()
    db.refresh(process)
    return process


@router.delete("/processes/{process_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_process(
    process_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    process = db.query(Process).filter(Process.id == process_id).first()
    if not process:
        raise HTTPException(status_code=404, detail="Proceso no encontrado")
    db.delete(process)
    db.commit()
