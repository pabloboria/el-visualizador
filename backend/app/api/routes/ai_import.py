import uuid
import threading
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.models.diagnostic import Diagnostic
from app.models.process import Process
from app.models.process_step import ProcessStep
from app.models.data_flow import DataFlow
from app.models.application import Application
from app.models.opportunity import Opportunity
from app.models.revenue_leakage import RevenueLeakage
from app.models.interview import Interview
from app.models.roi_calculation import ROICalculation
from app.models.step_person import StepPerson
from app.schemas.ai_import import (
    AIExtractionResult,
    AIImportConfirmPayload,
    AIImportConfirmResult,
)
from app.services.ai_extractor import extract_from_transcripts
from app.services.roi_engine import calculate_process_costs

router = APIRouter(tags=["ai-import"])

# ── Async job store ────────────────────────────────────────────────────────────
# Simple in-memory dict. Survives the request lifecycle; lost on server restart
# (acceptable: the user is waiting in the browser during extraction).

_jobs: dict[str, dict] = {}
_jobs_lock = threading.Lock()


def _cleanup_old_jobs() -> None:
    cutoff = datetime.utcnow() - timedelta(hours=1)
    with _jobs_lock:
        stale = [k for k, v in _jobs.items() if v["created_at"] < cutoff]
        for k in stale:
            del _jobs[k]


def _run_extraction(job_id: str, transcripts: list[str]) -> None:
    try:
        result = extract_from_transcripts(transcripts)
        with _jobs_lock:
            _jobs[job_id]["status"] = "done"
            _jobs[job_id]["result"] = result.model_dump()
    except ValueError as e:
        with _jobs_lock:
            _jobs[job_id]["status"] = "error"
            _jobs[job_id]["error"] = str(e)
    except RuntimeError as e:
        with _jobs_lock:
            _jobs[job_id]["status"] = "error"
            _jobs[job_id]["error"] = str(e)
    except Exception as e:
        err = str(e)
        if "529" in err or "overloaded" in err.lower():
            msg = "Los servidores de IA están saturados. Por favor, espera unos segundos e inténtalo de nuevo."
        else:
            msg = f"Error al procesar la transcripción: {err}"
        with _jobs_lock:
            _jobs[job_id]["status"] = "error"
            _jobs[job_id]["error"] = msg


class TranscriptPayload(BaseModel):
    transcripts: list[str]


@router.post(
    "/diagnostics/{diagnostic_id}/ai-import/extract",
    response_model=AIExtractionResult,
)
def ai_extract(
    diagnostic_id: uuid.UUID,
    payload: TranscriptPayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Sends transcript to Claude, returns structured preview.
    Nothing is written to the database here.
    """
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")

    if not payload.transcripts or not any(t.strip() for t in payload.transcripts):
        raise HTTPException(
            status_code=422,
            detail="Debe incluir al menos una transcripción con contenido.",
        )
    valid = [t for t in payload.transcripts if len(t.strip()) >= 50]
    if not valid:
        raise HTTPException(
            status_code=422,
            detail="La transcripción es demasiado corta para extraer datos.",
        )

    try:
        result = extract_from_transcripts(valid)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        # Raised by our retry logic when all attempts exhausted (529 overloaded)
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        err_str = str(e)
        if "529" in err_str or "overloaded" in err_str.lower():
            raise HTTPException(
                status_code=503,
                detail="Los servidores de IA están saturados en este momento. Por favor, espera unos segundos e inténtalo de nuevo.",
            )
        raise HTTPException(
            status_code=502,
            detail=f"Error al comunicarse con la API de IA: {err_str}",
        )

    return result


@router.post("/diagnostics/{diagnostic_id}/ai-import/extract-async")
def ai_extract_async(
    diagnostic_id: uuid.UUID,
    payload: TranscriptPayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Starts extraction in a background thread and returns a job_id immediately.
    The client should poll GET /ai-import/jobs/{job_id} every 2 seconds.
    """
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")

    valid = [t for t in payload.transcripts if len(t.strip()) >= 50]
    if not valid:
        raise HTTPException(
            status_code=422,
            detail="La transcripción es demasiado corta para extraer datos.",
        )

    job_id = str(uuid.uuid4())
    _cleanup_old_jobs()
    with _jobs_lock:
        _jobs[job_id] = {
            "status": "processing",
            "created_at": datetime.utcnow(),
            "result": None,
            "error": None,
        }

    thread = threading.Thread(target=_run_extraction, args=(job_id, valid), daemon=True)
    thread.start()

    return {"job_id": job_id, "status": "processing"}


@router.get("/ai-import/jobs/{job_id}")
def ai_job_status(
    job_id: str,
    _: User = Depends(require_admin),
):
    """
    Returns the current status of an async extraction job.
    - status: "processing" | "done" | "error"
    - result: AIExtractionResult (only when done)
    - error: str (only when error)
    """
    with _jobs_lock:
        job = _jobs.get(job_id)

    if not job:
        raise HTTPException(status_code=404, detail="Job no encontrado o expirado.")

    if job["status"] == "processing":
        return {"status": "processing"}

    if job["status"] == "error":
        return {"status": "error", "error": job["error"]}

    # Done — return result and remove from store
    result = job["result"]
    with _jobs_lock:
        _jobs.pop(job_id, None)

    return {"status": "done", "result": result}


@router.post(
    "/diagnostics/{diagnostic_id}/ai-import/confirm",
    response_model=AIImportConfirmResult,
    status_code=status.HTTP_201_CREATED,
)
def ai_confirm(
    diagnostic_id: uuid.UUID,
    payload: AIImportConfirmPayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Bulk-creates all confirmed/edited entities in a single transaction.
    Rolls back everything on any error.
    """
    diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        raise HTTPException(status_code=404, detail="Diagnóstico no encontrado")

    result = AIImportConfirmResult()

    try:
        # Shared normalizer — defined early so sections 1, 2, 3… can all use it
        import re as _re
        def _norm(s: str) -> str:
            s = s.lower().strip()
            for art in ['el ', 'la ', 'los ', 'las ', 'de ', 'del ', 'y ', 'e ']:
                s = s.replace(art, ' ')
            return _re.sub(r'\s+', ' ', s).strip()

        # 1. Applications — skip duplicates by name
        existing_app_names = {
            _norm(a.name)
            for a in db.query(Application).filter(Application.diagnostic_id == diagnostic_id).all()
        }
        for app_data in payload.applications:
            if _norm(app_data.name) in existing_app_names:
                continue
            app = Application(
                diagnostic_id=diagnostic_id,
                name=app_data.name,
                category=app_data.category,
                is_core=app_data.is_core,
                has_api=app_data.has_api,
                monthly_cost=app_data.monthly_cost,
            )
            db.add(app)
            result.applications_created += 1

        # 2. Processes + Steps + DataFlows
        # Load existing process names for this diagnostic to avoid duplicates
        existing_processes = db.query(Process).filter(Process.diagnostic_id == diagnostic_id).all()
        existing_names = {_norm(p.name): p.id for p in existing_processes}

        process_name_to_id: dict[str, object] = {}
        for proc_data in payload.processes:
            # Skip if a process with the same normalized name already exists
            if _norm(proc_data.name) in existing_names:
                process_name_to_id[proc_data.name] = existing_names[_norm(proc_data.name)]
                continue
            process = Process(
                diagnostic_id=diagnostic_id,
                name=proc_data.name,
                description=proc_data.description,
                engine=proc_data.engine,
                layer=proc_data.layer,
                process_type=proc_data.process_type,
                total_hours_week=proc_data.total_hours_week,
                people_involved=proc_data.people_involved,
                error_rate_monthly=proc_data.error_rate_monthly,
                avg_error_cost=proc_data.avg_error_cost,
                avg_cycle_time_hours=proc_data.avg_cycle_time_hours,
                frequency=proc_data.frequency,
                volume_per_period=proc_data.volume_per_period,
                customer_wait_days=proc_data.customer_wait_days,
                customer_abandonment_rate=proc_data.customer_abandonment_rate,
                customer_cost_per_abandonment=proc_data.customer_cost_per_abandonment,
                customer_impact_description=proc_data.customer_impact_description,
                growth_bottleneck_at_percent=proc_data.growth_bottleneck_at_percent,
                target_hours_week=proc_data.target_hours_week,
                target_error_rate_monthly=proc_data.target_error_rate_monthly,
                target_cycle_time_hours=proc_data.target_cycle_time_hours,
                target_people_involved=proc_data.target_people_involved,
                target_process_type=proc_data.target_process_type,
            )
            costs = calculate_process_costs(process)
            for k, v in costs.items():
                setattr(process, k, v)
            db.add(process)
            db.flush()  # get ID without committing
            result.processes_created += 1
            process_name_to_id[proc_data.name] = process.id

            # Steps — keep ordered list to resolve data_flow indices to real IDs
            step_objects: list[ProcessStep] = []
            for step_data in proc_data.steps:
                step = ProcessStep(
                    process_id=process.id,
                    step_order=step_data.step_order,
                    name=step_data.name,
                    description=step_data.description,
                    is_manual=step_data.is_manual,
                    is_bottleneck=step_data.is_bottleneck,
                    is_error_prone=step_data.is_error_prone,
                    is_decision_point=step_data.is_decision_point,
                    is_single_point_of_failure=step_data.is_single_point_of_failure,
                    avg_duration_minutes=step_data.avg_duration_minutes,
                    wait_time_minutes=step_data.wait_time_minutes,
                    to_be_is_automated=step_data.to_be_is_automated,
                    to_be_is_eliminated=step_data.to_be_is_eliminated,
                    to_be_duration_minutes=step_data.to_be_duration_minutes,
                    to_be_description=step_data.to_be_description,
                )
                db.add(step)
                db.flush()  # get ID for data flow resolution
                step_objects.append(step)
                result.steps_created += 1

                for person_data in step_data.persons:
                    if not person_data.person_name:
                        continue
                    sp = StepPerson(
                        step_id=step.id,
                        person_name=person_data.person_name,
                        person_role=person_data.person_role,
                        hourly_cost=person_data.hourly_cost,
                        hours_week_on_step=person_data.hours_week_on_step,
                        is_only_person=person_data.is_only_person,
                    )
                    db.add(sp)
                    result.persons_created += 1

            # DataFlows — resolve step indices to real UUIDs
            for flow_data in proc_data.data_flows:
                from_id = (
                    step_objects[flow_data.from_step_index].id
                    if flow_data.from_step_index is not None
                    and 0 <= flow_data.from_step_index < len(step_objects)
                    else None
                )
                to_id = (
                    step_objects[flow_data.to_step_index].id
                    if flow_data.to_step_index is not None
                    and 0 <= flow_data.to_step_index < len(step_objects)
                    else None
                )
                # Skip flows where both endpoints are unresolved
                if from_id is None and to_id is None:
                    continue
                flow = DataFlow(
                    process_id=process.id,
                    from_step_id=from_id,
                    to_step_id=to_id,
                    data_name=flow_data.data_name,
                    is_manual_transfer=flow_data.is_manual_transfer,
                    is_duplicate_entry=flow_data.is_duplicate_entry,
                    transfer_method=flow_data.transfer_method,
                    latency_hours=flow_data.latency_hours,
                    error_risk=flow_data.error_risk,
                )
                db.add(flow)
                result.data_flows_created += 1

        # 3. Opportunities + ROI — skip duplicates by name
        existing_opp_names = {
            _norm(o.name)
            for o in db.query(Opportunity).filter(Opportunity.diagnostic_id == diagnostic_id).all()
        }
        for opp_data in payload.opportunities:
            if _norm(opp_data.name) in existing_opp_names:
                continue
            linked_process_id = (
                process_name_to_id.get(opp_data.process_name)
                if opp_data.process_name else None
            )
            opp = Opportunity(
                diagnostic_id=diagnostic_id,
                name=opp_data.name,
                description=opp_data.description,
                opportunity_type=opp_data.opportunity_type,
                engine=opp_data.engine,
                layer=opp_data.layer,
                impact_score=opp_data.impact_score,
                effort_score=opp_data.effort_score,
                estimated_weeks=opp_data.estimated_weeks,
                process_id=linked_process_id,
                evidence_quotes=opp_data.evidence_quotes if opp_data.evidence_quotes else None,
            )
            db.add(opp)
            db.flush()  # get opp.id for ROI FK
            result.opportunities_created += 1

            # Create ROI calculation if any financial data was extracted
            from decimal import Decimal as D
            has_roi = any(v is not None for v in [
                opp_data.investment_amount,
                opp_data.annual_cost_saving,
                opp_data.annual_revenue_uplift,
                opp_data.annual_leakage_recovered,
                opp_data.payback_months,
            ])
            if has_roi:
                cost_saving = opp_data.annual_cost_saving or D("0")
                rev_uplift = opp_data.annual_revenue_uplift or D("0")
                leak_rec = opp_data.annual_leakage_recovered or D("0")
                total_savings = cost_saving + rev_uplift + leak_rec
                op_cost_annual = (opp_data.monthly_operational_cost or D("0")) * D("12")
                inv = opp_data.investment_amount or D("0")

                # Derive payback if not given but we have enough data
                payback = opp_data.payback_months
                if payback is None and total_savings > 0 and inv > 0:
                    payback = round(inv / (total_savings / D("12")), 1)

                # Derive ROI year 1: (net benefit year 1) / investment * 100
                roi_y1 = None
                if inv > 0 and total_savings > 0:
                    net_y1 = total_savings - op_cost_annual - inv
                    roi_y1 = round((net_y1 / inv) * D("100"), 2)

                roi = ROICalculation(
                    opportunity_id=opp.id,
                    annual_cost_saving=opp_data.annual_cost_saving,
                    annual_revenue_uplift=opp_data.annual_revenue_uplift,
                    annual_leakage_recovered=opp_data.annual_leakage_recovered,
                    total_annual_savings=total_savings if total_savings > 0 else None,
                    total_annual_value=total_savings if total_savings > 0 else None,
                    investment_amount=opp_data.investment_amount,
                    monthly_operational_cost=opp_data.monthly_operational_cost,
                    payback_months=payback,
                    roi_year1_percent=roi_y1,
                )
                db.add(roi)

        # 4. Revenue Leakages — skip duplicates by name
        existing_leak_names = {
            _norm(l.name)
            for l in db.query(RevenueLeakage).filter(RevenueLeakage.diagnostic_id == diagnostic_id).all()
        }
        for leak_data in payload.leakages:
            if _norm(leak_data.name) in existing_leak_names:
                continue
            from decimal import Decimal
            monthly = leak_data.monthly_amount
            annual = monthly * Decimal("12") if monthly is not None else None
            leak = RevenueLeakage(
                diagnostic_id=diagnostic_id,
                name=leak_data.name,
                category=leak_data.category,
                description=leak_data.description,
                monthly_amount=monthly,
                annual_amount=annual,
                evidence=leak_data.evidence,
                is_recoverable=leak_data.is_recoverable,
                recovery_percentage=leak_data.recovery_percentage,
            )
            db.add(leak)
            result.leakages_created += 1

        # 5. Interviews
        for int_data in payload.interviews:
            interview = Interview(
                diagnostic_id=diagnostic_id,
                interviewee_name=int_data.interviewee_name,
                interviewee_role=int_data.interviewee_role,
                interviewee_department=int_data.interviewee_department,
                interview_type=int_data.interview_type,
                duration_minutes=int_data.duration_minutes,
                data_credibility=int_data.data_credibility,
                pain_points=int_data.pain_points,
                workflow_observations=int_data.workflow_observations,
                key_quotes=int_data.key_quotes,
                raw_notes=int_data.raw_notes,
            )
            db.add(interview)
            result.interviews_created += 1

        db.commit()

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar los datos importados: {str(e)}",
        )

    return result
