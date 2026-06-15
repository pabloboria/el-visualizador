import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.ops_canvas import OpsCanvas
from app.models.user import User
from app.schemas.ops_canvas import OpsCanvasOut, OpsCanvasUpdate

router = APIRouter(tags=["ops_canvas"])


@router.get("/diagnostics/{diagnostic_id}/ops-canvas", response_model=OpsCanvasOut)
def get_canvas(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    canvas = db.query(OpsCanvas).filter(OpsCanvas.diagnostic_id == diagnostic_id).first()
    if not canvas:
        canvas = OpsCanvas(diagnostic_id=diagnostic_id)
        db.add(canvas)
        db.commit()
        db.refresh(canvas)
    return canvas


@router.put("/diagnostics/{diagnostic_id}/ops-canvas", response_model=OpsCanvasOut)
def update_canvas(diagnostic_id: uuid.UUID, payload: OpsCanvasUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    canvas = db.query(OpsCanvas).filter(OpsCanvas.diagnostic_id == diagnostic_id).first()
    if not canvas:
        canvas = OpsCanvas(diagnostic_id=diagnostic_id)
        db.add(canvas)
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(canvas, field, value)
    db.commit()
    db.refresh(canvas)
    return canvas
