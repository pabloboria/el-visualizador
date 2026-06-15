import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_admin
from app.models.company import Company
from app.models.diagnostic import Diagnostic
from app.models.process import Process
from app.models.process_step import ProcessStep
from app.models.step_person import StepPerson
from app.models.step_application import StepApplication
from app.models.data_flow import DataFlow
from app.models.process_overlap import ProcessOverlap
from app.models.revenue_leakage import RevenueLeakage
from app.models.opportunity import Opportunity
from app.models.roi_calculation import ROICalculation
from app.models.interview import Interview
from app.models.ops_canvas import OpsCanvas
from app.models.application import Application
from app.models.user import User
from app.schemas.company import CompanyCreate, CompanyOut, CompanyUpdate

router = APIRouter(prefix="/companies", tags=["companies"])


@router.get("", response_model=list[CompanyOut])
def list_companies(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        return db.query(Company).order_by(Company.name).all()
    # cliente solo ve su empresa
    if current_user.company_id:
        return db.query(Company).filter(Company.id == current_user.company_id).all()
    return []


@router.post("", response_model=CompanyOut, status_code=status.HTTP_201_CREATED)
def create_company(payload: CompanyCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    company = Company(**payload.model_dump())
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


@router.get("/{company_id}", response_model=CompanyOut)
def get_company(company_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Empresa no encontrada")
    if current_user.role == "client" and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    return company


@router.put("/{company_id}", response_model=CompanyOut)
def update_company(
    company_id: uuid.UUID,
    payload: CompanyUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Empresa no encontrada")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(company, field, value)
    db.commit()
    db.refresh(company)
    return company


@router.delete("/{company_id}", status_code=204)
def delete_company(
    company_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Empresa no encontrada")

    # Borrar en orden correcto (hijos antes que padres)
    diag_ids = [d.id for d in db.query(Diagnostic).filter(Diagnostic.company_id == company_id).all()]

    for diag_id in diag_ids:
        proc_ids = [p.id for p in db.query(Process).filter(Process.diagnostic_id == diag_id).all()]
        for proc_id in proc_ids:
            # data_flows antes que process_steps (FK from_step_id / to_step_id)
            db.query(DataFlow).filter(DataFlow.process_id == proc_id).delete(synchronize_session=False)
            step_ids = [s.id for s in db.query(ProcessStep).filter(ProcessStep.process_id == proc_id).all()]
            if step_ids:
                db.query(StepPerson).filter(StepPerson.step_id.in_(step_ids)).delete(synchronize_session=False)
                db.query(StepApplication).filter(StepApplication.step_id.in_(step_ids)).delete(synchronize_session=False)
            db.query(ProcessStep).filter(ProcessStep.process_id == proc_id).delete(synchronize_session=False)

        # roi_calculations → opportunities → processes (opportunities tiene FK a processes)
        opp_ids = [o.id for o in db.query(Opportunity).filter(Opportunity.diagnostic_id == diag_id).all()]
        if opp_ids:
            db.query(ROICalculation).filter(ROICalculation.opportunity_id.in_(opp_ids)).delete(synchronize_session=False)
        db.query(Opportunity).filter(Opportunity.diagnostic_id == diag_id).delete(synchronize_session=False)
        db.query(Application).filter(Application.diagnostic_id == diag_id).delete(synchronize_session=False)
        db.query(Process).filter(Process.diagnostic_id == diag_id).delete(synchronize_session=False)
        db.query(ProcessOverlap).filter(ProcessOverlap.diagnostic_id == diag_id).delete(synchronize_session=False)
        db.query(RevenueLeakage).filter(RevenueLeakage.diagnostic_id == diag_id).delete(synchronize_session=False)
        db.query(Interview).filter(Interview.diagnostic_id == diag_id).delete(synchronize_session=False)
        db.query(OpsCanvas).filter(OpsCanvas.diagnostic_id == diag_id).delete(synchronize_session=False)

    db.query(Diagnostic).filter(Diagnostic.company_id == company_id).delete(synchronize_session=False)
    db.query(User).filter(User.company_id == company_id).delete(synchronize_session=False)
    db.delete(company)
    db.commit()
