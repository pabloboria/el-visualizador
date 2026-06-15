import uuid
from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.diagnostic import Diagnostic
from app.models.process import Process
from app.models.revenue_leakage import RevenueLeakage
from app.models.opportunity import Opportunity
from app.models.roi_calculation import ROICalculation
from app.models.user import User
from app.schemas.diagnostic import DiagnosticCreate, DiagnosticOut, DiagnosticSummary, DiagnosticUpdate
from app.services.roi_engine import calculate_diagnostic_summary
from app.services.pdf_generator import generate_report_html

router = APIRouter(prefix="/diagnostics", tags=["diagnostics"])


def _check_access(current_user: User, diagnostic: Diagnostic):
    if current_user.role == "client" and diagnostic.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")


@router.get("", response_model=list[DiagnosticOut])
def list_diagnostics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        return db.query(Diagnostic).order_by(Diagnostic.created_at.desc()).all()
    return db.query(Diagnostic).filter(Diagnostic.company_id == current_user.company_id).all()


@router.post("", response_model=DiagnosticOut, status_code=status.HTTP_201_CREATED)
def create_diagnostic(payload: DiagnosticCreate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    data = payload.model_dump()
    data["created_by"] = current_user.id
    diag = Diagnostic(**data)
    db.add(diag)
    db.commit()
    db.refresh(diag)
    return diag


@router.get("/{diagnostic_id}", response_model=DiagnosticOut)
def get_diagnostic(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    _check_access(current_user, diag)
    return diag


@router.put("/{diagnostic_id}", response_model=DiagnosticOut)
def update_diagnostic(
    diagnostic_id: uuid.UUID,
    payload: DiagnosticUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(diag, field, value)
    db.commit()
    db.refresh(diag)
    return diag


@router.get("/{diagnostic_id}/summary", response_model=DiagnosticSummary)
def get_summary(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    _check_access(current_user, diag)
    return calculate_diagnostic_summary(db, diagnostic_id)


@router.get("/{diagnostic_id}/presentation")
def get_presentation(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    _check_access(current_user, diag)
    return {"presentation_steps": diag.presentation_steps or []}


@router.get("/{diagnostic_id}/export-pdf")
def export_pdf(
    diagnostic_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera y descarga un PDF profesional del informe de diagnóstico."""
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    _check_access(current_user, diag)

    summary = SimpleNamespace(**calculate_diagnostic_summary(db, diagnostic_id))
    processes = db.query(Process).filter(Process.diagnostic_id == diagnostic_id).order_by(Process.priority_order).all()
    leakages = db.query(RevenueLeakage).filter(RevenueLeakage.diagnostic_id == diagnostic_id).all()
    opportunities = db.query(Opportunity).filter(Opportunity.diagnostic_id == diagnostic_id).order_by(Opportunity.priority_order).all()

    opp_rois: dict = {}
    for opp in opportunities:
        roi = db.query(ROICalculation).filter(ROICalculation.opportunity_id == opp.id).first()
        if roi:
            opp_rois[str(opp.id)] = roi

    html = generate_report_html(diag, summary, processes, leakages, opportunities, opp_rois)

    try:
        import weasyprint  # noqa: PLC0415
        pdf_bytes = weasyprint.HTML(string=html).write_pdf()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error generando PDF: {exc}") from exc

    safe_name = (summary.company_name or str(diagnostic_id)).replace(" ", "_")[:40]
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="informe-{safe_name}.pdf"'},
    )


@router.put("/{diagnostic_id}/presentation")
def update_presentation(
    diagnostic_id: uuid.UUID,
    payload: dict,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")
    diag.presentation_steps = payload.get("presentation_steps", [])
    db.commit()
    return {"ok": True}
