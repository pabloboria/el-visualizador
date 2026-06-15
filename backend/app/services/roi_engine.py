"""
Motor de Cálculo ROI — Apralize Innovations
Fórmulas según Sección 5.1 del brief técnico V1.
"""
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

from app.models import ROICalculation, Opportunity, Process, Diagnostic
from app.models.step_application import StepApplication
from app.models.process_step import ProcessStep


def _d(value) -> Decimal:
    """Convierte a Decimal seguro."""
    if value is None:
        return Decimal("0")
    return Decimal(str(value))


def calculate_process_costs(process, steps=None) -> dict:
    """
    Calcula costes anuales de un proceso.
    Si se pasan los steps (con sus persons cargados), el coste de horas se calcula
    sumando hourly_cost × hours_week_on_step × 52 de cada persona.
    Si no, se usa el fallback: total_hours_week × 21 × 52.
    annual_cost_errors = error_rate_monthly × avg_error_cost × 12
    """
    if steps:
        annual_cost_hours = sum(
            _d(person.hourly_cost) * _d(person.hours_week_on_step) * 52
            for step in steps
            for person in (step.persons or [])
            if person.hourly_cost is not None and person.hours_week_on_step is not None
        )
        if annual_cost_hours == Decimal("0"):
            # Fallback si las personas no tienen coste configurado
            annual_cost_hours = _d(process.total_hours_week) * Decimal("21") * 52
    else:
        avg_hourly_cost = Decimal("21")  # Fallback cuando no hay datos de personas
        annual_cost_hours = _d(process.total_hours_week) * avg_hourly_cost * 52

    annual_cost_errors = _d(process.error_rate_monthly) * _d(process.avg_error_cost) * 12
    annual_cost_opportunity = Decimal("0")  # Se calcula en ROI por oportunidad
    total_annual_cost = annual_cost_hours + annual_cost_errors + annual_cost_opportunity

    return {
        "annual_cost_hours": annual_cost_hours,
        "annual_cost_errors": annual_cost_errors,
        "annual_cost_opportunity": annual_cost_opportunity,
        "total_annual_cost": total_annual_cost,
    }


def calculate_roi(roi: ROICalculation) -> ROICalculation:
    """
    Recalcula todos los campos derivados de un ROICalculation.
    payback_months = investment / (total_annual_value / 12)
    roi_year1 = ((total_annual_value - investment) / investment) × 100
    """
    # Ahorro en horas
    annual_hours_saving = _d(roi.hours_saved_week) * 52
    annual_cost_saving = annual_hours_saving * _d(roi.hourly_cost_profile)

    # Ahorro en errores
    annual_error_saving = _d(roi.errors_reduced_monthly) * _d(roi.avg_error_cost) * 12

    # Oportunidades recuperadas
    annual_opportunity_value = _d(roi.opportunities_recovered_monthly) * _d(roi.avg_opportunity_value) * 12

    # Revenue uplift
    annual_revenue_uplift = _d(roi.productive_hours_freed_week) * _d(roi.value_per_freed_hour) * 52

    # Totales
    annual_leakage = _d(roi.annual_leakage_recovered)
    total_annual_savings = annual_cost_saving + annual_error_saving
    total_annual_value = total_annual_savings + annual_opportunity_value + annual_revenue_uplift + annual_leakage

    # Inversión
    investment = _d(roi.investment_amount)
    if total_annual_value > Decimal("0"):
        monthly_value = total_annual_value / 12
        payback_months = (investment / monthly_value).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    else:
        payback_months = None  # Sin valor → frontend muestra "N/A"

    if investment > Decimal("0"):
        roi_year1_percent = (
            (total_annual_value - investment) / investment * 100
        ).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    elif total_annual_value > Decimal("0"):
        roi_year1_percent = None  # Inversión cero con beneficio → ROI infinito
    else:
        roi_year1_percent = Decimal("0")

    roi.annual_hours_saving = annual_hours_saving
    roi.annual_cost_saving = annual_cost_saving
    roi.annual_error_saving = annual_error_saving
    roi.annual_opportunity_value = annual_opportunity_value
    roi.annual_revenue_uplift = annual_revenue_uplift
    roi.total_annual_savings = total_annual_savings
    roi.total_annual_value = total_annual_value
    roi.payback_months = payback_months
    roi.roi_year1_percent = roi_year1_percent

    return roi


def calculate_global_dup_percent(db: Session, diagnostic_id) -> Decimal | None:
    """
    global_dup_percent = avg(step_applications.duplicate_percentage) across all steps
    """
    from sqlalchemy import func, select
    from app.models.process_step import ProcessStep
    from app.models.process import Process

    result = db.execute(
        select(func.avg(StepApplication.duplicate_percentage))
        .join(ProcessStep, StepApplication.step_id == ProcessStep.id)
        .join(Process, ProcessStep.process_id == Process.id)
        .where(Process.diagnostic_id == diagnostic_id)
        .where(StepApplication.duplicate_percentage.isnot(None))
    ).scalar()

    return Decimal(str(result)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP) if result else None


def calculate_diagnostic_summary(db: Session, diagnostic_id) -> dict:
    """
    Calcula el resumen ejecutivo de KPIs para el dashboard cliente.
    """
    diagnostic = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diagnostic:
        return {}

    processes = diagnostic.processes
    opportunities = diagnostic.opportunities
    leakages = diagnostic.revenue_leakages

    total_hours_week = sum(_d(p.total_hours_week) for p in processes)
    total_inefficiency_cost = sum(_d(p.total_annual_cost) for p in processes)
    total_savings_potential = sum(
        _d(o.roi_calculation.total_annual_value) for o in opportunities if o.roi_calculation
    )
    total_revenue_leakage = sum(_d(l.annual_amount) for l in leakages)
    global_dup = calculate_global_dup_percent(db, diagnostic_id)

    # Detectar si hay oportunidades sin ROI calculado (distingue "ROI=0 real" de "pendiente")
    has_uncomputed_roi = any(o.roi_calculation is None for o in opportunities)

    # SPOF: pasos marcados como punto único de fallo en procesos
    spof_steps_count = sum(
        1 for p in processes for s in p.steps if s.is_single_point_of_failure
    )

    # Persistir valores cacheados para que consultas directas al modelo sean consistentes
    diagnostic.total_inefficiency_cost = total_inefficiency_cost
    diagnostic.total_savings_potential = total_savings_potential
    diagnostic.total_revenue_leakage = total_revenue_leakage
    db.commit()

    return {
        "diagnostic_id": str(diagnostic_id),
        "company_name": diagnostic.company.name if diagnostic.company else "",
        "total_inefficiency_cost": total_inefficiency_cost,
        "total_savings_potential": total_savings_potential,
        "total_revenue_leakage": total_revenue_leakage,
        "processes_count": len(processes),
        "hours_week_manual": total_hours_week,
        "opportunities_count": len(opportunities),
        "global_dup_percent": global_dup,
        "has_uncomputed_roi": has_uncomputed_roi,
        "spof_steps_count": spof_steps_count,
    }


def simulate_opportunities(db: Session, diagnostic_id, active_opportunity_ids: list, growth_percent: float = 0) -> dict:
    """
    Simula el resultado de activar un subconjunto de oportunidades.
    growth_percent: escala lineal los volúmenes (versión básica del brief).
    """
    if growth_percent < -100:
        growth_percent = -100
    growth_factor = Decimal(str(1 + growth_percent / 100))

    total_investment = Decimal("0")
    total_savings = Decimal("0")
    total_revenue_uplift = Decimal("0")
    total_leakage_recovered = Decimal("0")
    total_value = Decimal("0")

    rows = []
    for opp_id in active_opportunity_ids:
        opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
        if not opp or not opp.roi_calculation:
            continue
        roi = opp.roi_calculation
        inv = _d(roi.investment_amount)
        savings = _d(roi.total_annual_savings) * growth_factor
        uplift = _d(roi.annual_revenue_uplift) * growth_factor
        leakage = _d(roi.annual_leakage_recovered)
        value = savings + uplift + leakage

        total_investment += inv
        total_savings += savings
        total_revenue_uplift += uplift
        total_leakage_recovered += leakage
        total_value += value

        payback = (
            (inv / (value / 12)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
            if value > Decimal("0") else None
        )
        rows.append({
            "opportunity_id": str(opp_id),
            "name": opp.name,
            "investment": inv,
            "annual_savings": savings,
            "revenue_uplift": uplift,
            "leakage_recovered": leakage,
            "total_value": value,
            "payback_months": payback,
        })

    if total_value > Decimal("0"):
        global_payback = (total_investment / (total_value / 12)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    else:
        global_payback = None

    if total_investment > Decimal("0"):
        global_roi = (
            (total_value - total_investment) / total_investment * 100
        ).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    elif total_value > Decimal("0"):
        global_roi = None  # ROI infinito (sin inversión)
    else:
        global_roi = Decimal("0")

    return {
        "rows": rows,
        "totals": {
            "investment": total_investment,
            "annual_savings": total_savings,
            "revenue_uplift": total_revenue_uplift,
            "leakage_recovered": total_leakage_recovered,
            "total_value": total_value,
            "payback_months": global_payback,
            "roi_year1_percent": global_roi,
        },
        "cumulative_24m": _cumulative_chart(total_investment, total_value),
    }


def _cumulative_chart(investment: Decimal, annual_value: Decimal) -> list[dict]:
    """Genera los puntos del gráfico de área acumulado a 24 meses."""
    monthly = annual_value / 12
    points = []
    for month in range(1, 25):
        net = (monthly * month) - investment
        points.append({"month": month, "net_value": float(net), "cumulative_savings": float(monthly * month)})
    return points
