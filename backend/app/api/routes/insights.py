from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.diagnostic import Diagnostic
from app.models.user import User
from app.services import insight_engine

router = APIRouter(tags=["insights"])


def _check_access(current_user: User, diagnostic: Diagnostic):
    if current_user.role == "client" and diagnostic.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")


@router.get("/diagnostics/{diagnostic_id}/insights")
def get_insights(
    diagnostic_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns AI-generated insights for a diagnostic.
    - If cache is fresh (< 24h): returns immediately.
    - If cache is stale: returns stale data immediately and triggers background refresh.
    - If no cache: generates synchronously (first call only).
    """
    diagnostic = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diagnostic:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    _check_access(current_user, diagnostic)

    # First-ever call: generate synchronously so the client gets real data
    if not diagnostic.ai_insights:
        return insight_engine.generate_insights(db, diagnostic_id)

    stale_data, needs_refresh = insight_engine.get_stale_and_refresh_background(db, diagnostic_id)

    if needs_refresh:
        # Return stale immediately, refresh in background
        background_tasks.add_task(insight_engine.generate_insights, db, diagnostic_id)

    return stale_data


@router.post("/diagnostics/{diagnostic_id}/insights/refresh")
def refresh_insights(
    diagnostic_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Force-regenerates insights regardless of cache age."""
    diagnostic = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diagnostic:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    _check_access(current_user, diagnostic)

    return insight_engine.generate_insights(db, diagnostic_id)
