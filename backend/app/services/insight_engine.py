"""
insight_engine.py — Operational Intelligence Engine

Two-phase pipeline:
  1. Pure Python pre-analysis (~50ms): extracts structured signals from existing DB data
  2. Single Claude call: translates signals into 3–5 consulting-grade insights in Spanish

Results are cached in diagnostics.ai_insights + insights_generated_at (24h TTL).
"""
import json
import time
import uuid
import logging
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import anthropic
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.diagnostic import Diagnostic
from app.models.process import Process
from app.models.process_step import ProcessStep
from app.models.step_person import StepPerson
from app.models.step_application import StepApplication
from app.models.data_flow import DataFlow
from app.models.opportunity import Opportunity
from app.models.roi_calculation import ROICalculation
from app.models.revenue_leakage import RevenueLeakage

logger = logging.getLogger(__name__)

CACHE_TTL_HOURS = 24
MAX_INSIGHTS = 5
_RETRY_DELAYS = [5, 10, 20, 40, 60, 90]


# ── Helpers ───────────────────────────────────────────────────────────────────

def _float(v) -> float:
    if v is None:
        return 0.0
    return float(v)


def _fmt_eur(v: float) -> str:
    if v >= 1_000_000:
        return f"€{v / 1_000_000:.1f}M"
    if v >= 1_000:
        return f"€{round(v / 1000)}K"
    return f"€{round(v)}"


# ── Phase 1: Python pre-analysis ─────────────────────────────────────────────

def _extract_signals(db: Session, diagnostic_id: str) -> dict:
    """
    Queries the DB and computes structured signals without AI.
    Returns a dict ready to inject into the Claude prompt.
    """
    # Load all processes for this diagnostic
    processes = (
        db.query(Process)
        .filter(Process.diagnostic_id == diagnostic_id)
        .all()
    )
    if not processes:
        return {}

    process_map = {str(p.id): p for p in processes}

    # Load all steps and their persons/applications
    process_ids = [p.id for p in processes]
    steps = (
        db.query(ProcessStep)
        .filter(ProcessStep.process_id.in_(process_ids))
        .all()
    )
    step_map = {str(s.id): s for s in steps}

    persons = (
        db.query(StepPerson)
        .filter(StepPerson.step_id.in_([s.id for s in steps]))
        .all()
    ) if steps else []

    applications = (
        db.query(StepApplication)
        .filter(StepApplication.step_id.in_([s.id for s in steps]))
        .all()
    ) if steps else []

    data_flows = (
        db.query(DataFlow)
        .filter(DataFlow.process_id.in_(process_ids))
        .all()
    ) if process_ids else []

    # ── Signal 1: Growth cliffs ───────────────────────────────────────────────
    growth_cliffs = []
    for p in processes:
        cliff = _float(p.growth_bottleneck_at_percent)
        if cliff > 0:
            growth_cliffs.append({
                "process_id":   str(p.id),
                "process_name": p.name,
                "breaks_at_pct": cliff,
                "annual_cost":  _float(p.total_annual_cost),
            })
    growth_cliffs.sort(key=lambda x: x["breaks_at_pct"])

    # ── Signal 2: Person concentration / SPOF ────────────────────────────────
    person_totals: dict[str, dict] = {}
    for person in persons:
        key = person.person_name.strip().lower() if person.person_name else "unknown"
        if key not in person_totals:
            person_totals[key] = {
                "name":            person.person_name,
                "role":            person.person_role,
                "hourly_cost":     _float(person.hourly_cost),
                "total_hours":     0.0,
                "is_only_count":   0,
                "step_names":      [],
            }
        person_totals[key]["total_hours"]  += _float(person.hours_week_on_step)
        if person.is_only_person:
            person_totals[key]["is_only_count"] += 1
        s = step_map.get(str(person.step_id))
        if s:
            person_totals[key]["step_names"].append(s.name)

    total_operational_hours = sum(p["total_hours"] for p in person_totals.values())
    spof_persons = []
    for pdata in person_totals.values():
        if pdata["is_only_count"] > 0 and total_operational_hours > 0:
            pct = round(pdata["total_hours"] / total_operational_hours * 100, 1)
            annual_cost = pdata["hourly_cost"] * pdata["total_hours"] * 52
            spof_persons.append({
                "name":          pdata["name"],
                "role":          pdata["role"],
                "pct_capacity":  pct,
                "annual_cost":   round(annual_cost),
                "spof_steps":    pdata["is_only_count"],
                "step_names":    pdata["step_names"][:3],
            })
    spof_persons.sort(key=lambda x: -x["pct_capacity"])

    # ── Signal 3: Error chains in DataFlows ──────────────────────────────────
    high_risk_flows = [f for f in data_flows if f.error_risk == "high"]
    error_chains = []
    for process in processes:
        process_flows = [f for f in high_risk_flows if str(f.process_id) == str(process.id)]
        if len(process_flows) >= 2:
            step_names = []
            for f in process_flows[:4]:
                if f.from_step_id and str(f.from_step_id) in step_map:
                    sname = step_map[str(f.from_step_id)].name
                    if sname not in step_names:
                        step_names.append(sname)
            error_chains.append({
                "process_id":        str(process.id),
                "process_name":      process.name,
                "high_risk_count":   len(process_flows),
                "annual_cost_errors": _float(process.annual_cost_errors),
                "step_names":        step_names,
            })
    error_chains.sort(key=lambda x: -x["annual_cost_errors"])

    # ── Signal 4: Duplicate data hotspots ────────────────────────────────────
    app_dup: dict[str, dict] = {}
    for app_usage in applications:
        dup_pct = _float(app_usage.duplicate_percentage)
        if dup_pct < 20:
            continue
        app_name = app_usage.application.name if app_usage.application else "Aplicación desconocida"
        if app_name not in app_dup:
            app_dup[app_name] = {"name": app_name, "pct_values": [], "step_count": 0}
        app_dup[app_name]["pct_values"].append(dup_pct)
        app_dup[app_name]["step_count"] += 1

    dup_hotspots = []
    for aname, adata in app_dup.items():
        if not adata["pct_values"]:
            continue
        avg_dup = sum(adata["pct_values"]) / len(adata["pct_values"])
        if avg_dup >= 30:
            dup_hotspots.append({
                "app_name":   aname,
                "avg_dup_pct": round(avg_dup, 1),
                "step_count": adata["step_count"],
            })
    dup_hotspots.sort(key=lambda x: -x["avg_dup_pct"])

    # ── Signal 5: Cross-process bottleneck cascades ──────────────────────────
    # Identify bottleneck steps and estimate combined cost impact
    bottleneck_steps = [s for s in steps if s.is_bottleneck]
    cross_process_pairs = []
    if len(processes) >= 2 and bottleneck_steps:
        for step in bottleneck_steps[:3]:
            p = process_map.get(str(step.process_id))
            if p:
                downstream_cost = sum(
                    _float(op.total_annual_cost)
                    for op in processes
                    if str(op.id) != str(p.id) and _float(op.total_annual_cost) > 0
                )
                if downstream_cost > 0:
                    cross_process_pairs.append({
                        "bottleneck_process":  p.name,
                        "bottleneck_step":     step.name,
                        "downstream_cost_est": round(downstream_cost * 0.15),
                    })

    # ── Summary metrics ───────────────────────────────────────────────────────
    total_cost = sum(_float(p.total_annual_cost) for p in processes)
    top_process = max(processes, key=lambda p: _float(p.total_annual_cost), default=None)

    return {
        "total_annual_cost":    round(total_cost),
        "processes_count":      len(processes),
        "top_process":          {"name": top_process.name, "cost": round(_float(top_process.total_annual_cost))} if top_process else None,
        "growth_cliffs":        growth_cliffs[:3],
        "spof_persons":         spof_persons[:3],
        "error_chains":         error_chains[:3],
        "dup_hotspots":         dup_hotspots[:3],
        "cross_process_pairs":  cross_process_pairs[:2],
        "financial":            _extract_financial_signals(db, diagnostic_id),
    }


def _extract_financial_signals(db: Session, diagnostic_id: str) -> dict:
    opps = db.query(Opportunity).filter(Opportunity.diagnostic_id == diagnostic_id).all()
    opp_ids = [o.id for o in opps]
    rois = {r.opportunity_id: r for r in db.query(ROICalculation).filter(
        ROICalculation.opportunity_id.in_(opp_ids)
    ).all()} if opp_ids else {}

    high_value_no_plan = []
    for o in opps:
        roi = rois.get(o.id)
        if roi and _float(roi.total_annual_value) > 20_000 and not roi.investment_amount:
            high_value_no_plan.append({
                "name": o.name,
                "annual_value": round(_float(roi.total_annual_value)),
            })

    leakages = db.query(RevenueLeakage).filter(
        RevenueLeakage.diagnostic_id == diagnostic_id,
        RevenueLeakage.is_recoverable == True,
    ).all()
    total_recoverable = sum(_float(l.annual_amount) for l in leakages)

    unscored = len([o for o in opps if o.impact_score is None])

    return {
        "high_value_no_plan":       high_value_no_plan[:5],
        "total_recoverable_leakage": round(total_recoverable),
        "recoverable_leakage_count": len(leakages),
        "unscored_opportunities":    unscored,
        "total_opportunities":       len(opps),
    }


# ── Phase 2: Claude call ──────────────────────────────────────────────────────

_SYSTEM_PROMPT = """Eres un consultor senior de operaciones con 20 años de experiencia en transformación de empresas medianas. Tu estilo es directo, ejecutivo y basado en datos. Nunca uses palabras vacías como "se podría explorar" o "es recomendable".

Tu misión: analizar las señales operativas de una empresa y producir entre 3 y 5 insights de alto impacto en formato JSON.

REGLAS CRÍTICAS:
1. Cada insight debe incluir AL MENOS UN número específico (€, %, horas, personas).
2. El headline tiene MÁXIMO 10 palabras. Usa forma declarativa, no interrogativa.
3. La evidence tiene MÁXIMO 25 palabras con el dato numérico más relevante en negrita con **asteriscos**.
4. Prioriza por impacto financiero: los insights de mayor € van primero.
5. Solo usa datos presentes en las señales recibidas. Cero alucinaciones.
6. Si las señales son escasas, devuelve entre 1 y 3 insights en lugar de forzar 5.

Tipos disponibles:
- "cross_process": cuando un cuello de botella en un proceso afecta a otros
- "person_risk": cuando una persona concentra demasiada capacidad operativa sin sustituto
- "error_cascade": cuando hay cadenas de flujos de datos de alto riesgo
- "duplicate_hotspot": cuando una herramienta acumula reentrada manual excesiva
- "growth_cliff": cuando un proceso colapsa a un % de crecimiento concreto
- "financial_leak": cuando hay ingresos recuperables sin plan de acción o valor alto sin inversión definida

Severidades:
- "critical": riesgo sistémico o pérdida > €50K/año o colapso operativo inminente
- "high": impacto > €20K/año o riesgo de continuidad real
- "medium": ineficiencia identificable y cuantificable < €20K/año

Responde ÚNICAMENTE con JSON válido, sin markdown fences:
{
  "insights": [
    {
      "id": "uuid-string",
      "type": "person_risk",
      "severity": "critical",
      "headline": "María García concentra el 68% de la capacidad operativa",
      "evidence": "**68%** de la carga semanal sin sustituto — riesgo existencial si causa baja.",
      "process_ids": ["uuid-del-proceso-afectado"],
      "quantified_impact": 94000
    }
  ]
}"""


def _call_claude(signals: dict) -> list[dict]:
    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    prompt = f"Señales operativas del diagnóstico:\n{json.dumps(signals, ensure_ascii=False, indent=2)}"

    for attempt, delay in enumerate([0] + _RETRY_DELAYS):
        if delay:
            time.sleep(delay)
        try:
            response = client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=2048,
                temperature=0,
                system=_SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}],
            )
            raw = response.content[0].text.strip()
            # Strip markdown fences if present
            if raw.startswith("```"):
                raw = raw.split("\n", 1)[1].rsplit("```", 1)[0]
            parsed = json.loads(raw)
            insights = parsed.get("insights", [])
            # Ensure each insight has a valid UUID
            for ins in insights:
                if not ins.get("id"):
                    ins["id"] = str(uuid.uuid4())
            return insights
        except (anthropic.RateLimitError, anthropic.APIStatusError) as e:
            if attempt >= len(_RETRY_DELAYS):
                logger.error("Claude insights: all retries exhausted — %s", e)
                return []
            logger.warning("Claude insights rate limit, retrying in %ds", delay)
        except (json.JSONDecodeError, KeyError) as e:
            logger.error("Claude insights: JSON parse error — %s", e)
            return []
        except Exception as e:
            logger.error("Claude insights: unexpected error — %s", e)
            return []
    return []


# ── Public API ────────────────────────────────────────────────────────────────

def is_cache_fresh(diagnostic: Diagnostic) -> bool:
    if not diagnostic.insights_generated_at or not diagnostic.ai_insights:
        return False
    age = datetime.now(timezone.utc) - diagnostic.insights_generated_at.replace(tzinfo=timezone.utc)
    return age < timedelta(hours=CACHE_TTL_HOURS)


def generate_insights(db: Session, diagnostic_id: str) -> dict:
    """
    Full pipeline: extract signals → call Claude → persist and return.
    Returns the insights payload dict.
    """
    signals = _extract_signals(db, diagnostic_id)

    insights = []
    if signals:
        insights = _call_claude(signals)
    else:
        logger.info("No signals found for diagnostic %s — returning empty insights", diagnostic_id)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "insights":     insights,
    }

    # Persist to DB
    db.query(Diagnostic).filter(
        Diagnostic.id == diagnostic_id
    ).update({
        "ai_insights":            payload,
        "insights_generated_at":  datetime.now(timezone.utc),
    })
    db.commit()

    return payload


def get_or_generate_insights(db: Session, diagnostic_id: str) -> dict:
    """
    Returns cached insights if fresh (< 24h), otherwise generates synchronously.
    Used by the main endpoint when fresh cache is required.
    """
    diagnostic = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diagnostic:
        return {"generated_at": datetime.now(timezone.utc).isoformat(), "insights": []}

    if is_cache_fresh(diagnostic):
        return diagnostic.ai_insights

    return generate_insights(db, diagnostic_id)


def get_stale_and_refresh_background(db: Session, diagnostic_id: str) -> tuple[dict, bool]:
    """
    Returns (stale_data, needs_refresh).
    Caller uses BackgroundTasks to trigger refresh if needed.
    """
    diagnostic = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diagnostic:
        return {"generated_at": datetime.now(timezone.utc).isoformat(), "insights": []}, False

    if is_cache_fresh(diagnostic):
        return diagnostic.ai_insights, False

    stale = diagnostic.ai_insights or {"generated_at": None, "insights": []}
    return stale, True
