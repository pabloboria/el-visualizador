import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.data_flow import DataFlow
from app.models.user import User
from app.schemas.data_flow import DataFlowCreate, DataFlowOut, DataFlowUpdate

router = APIRouter(tags=["data_flows"])


@router.get("/processes/{process_id}/data-flows", response_model=list[DataFlowOut])
def list_flows(process_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(DataFlow).filter(DataFlow.process_id == process_id).all()


@router.post("/processes/{process_id}/data-flows", response_model=DataFlowOut, status_code=201)
def create_flow(process_id: uuid.UUID, payload: DataFlowCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    data = payload.model_dump()
    data["process_id"] = process_id
    flow = DataFlow(**data)
    db.add(flow)
    db.commit()
    db.refresh(flow)
    return flow


@router.put("/data-flows/{flow_id}", response_model=DataFlowOut)
def update_flow(flow_id: uuid.UUID, payload: DataFlowUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    flow = db.query(DataFlow).filter(DataFlow.id == flow_id).first()
    if not flow:
        raise HTTPException(status_code=404, detail="Flujo no encontrado")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(flow, field, value)
    db.commit()
    db.refresh(flow)
    return flow


@router.delete("/data-flows/{flow_id}", status_code=204)
def delete_flow(flow_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    flow = db.query(DataFlow).filter(DataFlow.id == flow_id).first()
    if flow:
        db.delete(flow)
        db.commit()
