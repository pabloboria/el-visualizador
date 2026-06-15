import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.application import Application
from app.models.user import User
from app.schemas.application import ApplicationCreate, ApplicationOut, ApplicationUpdate

router = APIRouter(tags=["applications"])


@router.get("/diagnostics/{diagnostic_id}/applications", response_model=list[ApplicationOut])
def list_apps(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Application).filter(Application.diagnostic_id == diagnostic_id).all()


@router.post("/diagnostics/{diagnostic_id}/applications", response_model=ApplicationOut, status_code=201)
def create_app(diagnostic_id: uuid.UUID, payload: ApplicationCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    app = Application(**payload.model_dump(), diagnostic_id=diagnostic_id)
    db.add(app)
    db.commit()
    db.refresh(app)
    return app


@router.put("/applications/{app_id}", response_model=ApplicationOut)
def update_app(app_id: uuid.UUID, payload: ApplicationUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    app = db.query(Application).filter(Application.id == app_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Aplicación no encontrada")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(app, field, value)
    db.commit()
    db.refresh(app)
    return app


@router.delete("/applications/{app_id}", status_code=204)
def delete_app(app_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    app = db.query(Application).filter(Application.id == app_id).first()
    if app:
        db.delete(app)
        db.commit()
