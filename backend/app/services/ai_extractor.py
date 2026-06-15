import json
import time
import anthropic
from pydantic import ValidationError
from app.core.config import settings
from app.schemas.ai_import import AIExtractionResult

_VALID_ENGINE = {"captacion", "entrega", "soporte"}
_VALID_LAYER = {"external", "intermediate", "core"}
_VALID_PROCESS_TYPE = {"manual", "semi_automated", "automated"}
_VALID_CONFIDENCE = {"high", "medium", "low"}
_VALID_TRANSFER = {"copy_paste", "email", "verbal", "api", "automatic"}
_VALID_RISK = {"low", "medium", "high"}
_VALID_OPP_TYPE = {"quick_win", "strategic", "nice_to_have"}
_VALID_APP_CAT = {"erp", "crm", "communication", "spreadsheet", "custom", "paper"}
_VALID_LEAK_CAT = {"unbilled_hours", "lost_leads", "lost_renewals", "uncollected", "unbilled_services", "uncontrolled_discounts"}
_VALID_INTERVIEW_TYPE = {"executive", "operative", "validation"}


def _to_int(v):
    """Convert any float to int (rounds). Leave None/int as-is."""
    if isinstance(v, float):
        return round(v)
    return v


# Decimal fields at process level that must be numeric or None
_PROC_DECIMAL_FIELDS = {
    "total_hours_week", "error_rate_monthly", "avg_error_cost", "avg_cycle_time_hours",
    "customer_wait_days", "customer_abandonment_rate", "customer_cost_per_abandonment",
    "growth_bottleneck_at_percent", "target_hours_week", "target_error_rate_monthly",
    "target_cycle_time_hours",
}
_STEP_DECIMAL_FIELDS = {"avg_duration_minutes", "wait_time_minutes", "to_be_duration_minutes"}
_OPP_DECIMAL_FIELDS = {"investment_amount", "monthly_operational_cost", "annual_cost_saving",
                        "annual_revenue_uplift", "annual_leakage_recovered", "payback_months"}
_LEAK_DECIMAL_FIELDS = {"monthly_amount", "recovery_percentage"}


def _coerce_decimal(v):
    """Return v if numeric/None, attempt string parse, else None."""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        cleaned = v.strip().lower()
        if cleaned in ("null", "none", "", "n/a", "-"):
            return None
        try:
            return float(cleaned)
        except (ValueError, TypeError):
            return None
    return v


def _sanitize(data: dict) -> dict:
    """Sanitize AI output: replace invalid Literal values with None to avoid Pydantic errors."""
    for proc in data.get("processes", []):
        if proc.get("engine") not in _VALID_ENGINE: proc["engine"] = None
        if proc.get("layer") not in _VALID_LAYER: proc["layer"] = None
        if proc.get("process_type") not in _VALID_PROCESS_TYPE: proc["process_type"] = None
        if proc.get("target_process_type") not in _VALID_PROCESS_TYPE: proc["target_process_type"] = None
        if proc.get("confidence") not in _VALID_CONFIDENCE: proc["confidence"] = "medium"
        proc["people_involved"] = _to_int(proc.get("people_involved"))
        proc["volume_per_period"] = _to_int(proc.get("volume_per_period"))
        proc["target_people_involved"] = _to_int(proc.get("target_people_involved"))
        for field in _PROC_DECIMAL_FIELDS:
            if field in proc:
                proc[field] = _coerce_decimal(proc[field])
        for step in proc.get("steps", []):
            if step.get("confidence") not in _VALID_CONFIDENCE: step["confidence"] = "medium"
            step["step_order"] = _to_int(step.get("step_order"))
            for field in _STEP_DECIMAL_FIELDS:
                if field in step:
                    step[field] = _coerce_decimal(step[field])
            for person in step.get("persons", []):
                if isinstance(person, dict):
                    if "hours_week_on_step" in person:
                        person["hours_week_on_step"] = _coerce_decimal(person["hours_week_on_step"])
                    if "hourly_cost" in person:
                        person["hourly_cost"] = _coerce_decimal(person["hourly_cost"])
        for flow in proc.get("data_flows", []):
            if flow.get("transfer_method") not in _VALID_TRANSFER: flow["transfer_method"] = None
            if flow.get("error_risk") not in _VALID_RISK: flow["error_risk"] = None
            if flow.get("confidence") not in _VALID_CONFIDENCE: flow["confidence"] = "medium"
            flow["from_step_index"] = _to_int(flow.get("from_step_index"))
            flow["to_step_index"] = _to_int(flow.get("to_step_index"))
    for app in data.get("applications", []):
        if app.get("category") not in _VALID_APP_CAT: app["category"] = None
        if app.get("confidence") not in _VALID_CONFIDENCE: app["confidence"] = "medium"
        if "monthly_cost" in app:
            app["monthly_cost"] = _coerce_decimal(app["monthly_cost"])
    for opp in data.get("opportunities", []):
        if opp.get("opportunity_type") not in _VALID_OPP_TYPE: opp["opportunity_type"] = None
        if opp.get("confidence") not in _VALID_CONFIDENCE: opp["confidence"] = "medium"
        opp["impact_score"] = _to_int(opp.get("impact_score"))
        opp["effort_score"] = _to_int(opp.get("effort_score"))
        opp["estimated_weeks"] = _to_int(opp.get("estimated_weeks"))
        for field in _OPP_DECIMAL_FIELDS:
            if field in opp:
                opp[field] = _coerce_decimal(opp[field])
        raw_quotes = opp.get("evidence_quotes")
        if isinstance(raw_quotes, list):
            opp["evidence_quotes"] = [q[:120] for q in raw_quotes if isinstance(q, str)][:3]
        else:
            opp.pop("evidence_quotes", None)
    for leak in data.get("leakages", []):
        if leak.get("category") not in _VALID_LEAK_CAT: leak["category"] = None
        if leak.get("confidence") not in _VALID_CONFIDENCE: leak["confidence"] = "medium"
        for field in _LEAK_DECIMAL_FIELDS:
            if field in leak:
                leak[field] = _coerce_decimal(leak[field])
    for interview in data.get("interviews", []):
        if interview.get("interview_type") not in _VALID_INTERVIEW_TYPE: interview["interview_type"] = None
        if interview.get("data_credibility") not in _VALID_CONFIDENCE: interview["data_credibility"] = None
        if interview.get("confidence") not in _VALID_CONFIDENCE: interview["confidence"] = "medium"
        interview["duration_minutes"] = _to_int(interview.get("duration_minutes"))
        if not isinstance(interview.get("pain_points"), list): interview["pain_points"] = []
        if not isinstance(interview.get("key_quotes"), list): interview["key_quotes"] = []
        for pp in interview.get("pain_points", []):
            if isinstance(pp, dict):
                pp["impact_hours_week"] = _to_int(pp.get("impact_hours_week"))
                pp["impact_euros_month"] = _to_int(pp.get("impact_euros_month"))
    return data

# ── Shared rules injected into every call ──────────────────────────────────────

_SHARED_RULES = """
REGLA CRÍTICA: Responde ÚNICAMENTE con JSON válido — sin markdown fences, sin texto fuera del JSON.
REGLA DE TAMAÑO: Omite del JSON todo campo cuyo valor sea null o igual al default (false, [], "").
Descripciones: máximo 80 caracteres. extraction_notes: máximo 400 caracteres.

REGLA ANTI-INVENCIÓN (OBLIGATORIA): NUNCA inventes, estimes ni supongas valores que no estén
afirmados explícitamente en la transcripción. Si un dato numérico no se menciona, omite el campo
por completo — NO uses 0, NO uses valores por defecto, NO hagas suposiciones. Incluye SOLO lo que
se diga literalmente. Si un proceso existe pero no se dan cifras, inclúyelo sin campos numéricos.

REGLA DE NOMBRES (OBLIGATORIA): Los nombres de procesos y pasos deben tener MÁXIMO 4 PALABRAS.
Usa verbos en infinitivo + objeto directo específico. Cada nombre debe identificar unívocamente la acción.
- BIEN: "Generar presupuesto", "Validar albarán proveedor", "Firmar acta recepción"
- MAL: "Recepción y verificación de facturas entrantes" (demasiado largo)
- MAL: "Gestionar" o "Procesar" sin objeto directo (demasiado vago)

REGLA ANTI-DUPLICADOS (OBLIGATORIA): Si hay varias transcripciones o partes, un proceso/fuga/oportunidad
que ya apareció en una parte anterior NO debe repetirse aunque se vuelva a mencionar.
Extrae CADA entidad UNA SOLA VEZ. Si en una parte se añaden cifras nuevas de algo ya mencionado,
consolídalo en la primera aparición.

REGLA ANTI-GRANULARIDAD (OBLIGATORIA): Un PROCESO es una secuencia de actividades recurrentes con
responsable propio, disparador (input) claro y resultado (output) definido.
  NO son procesos independientes:
  - Actividades que son PASOS de un proceso mayor (ej: "Visita de medición" es un PASO de
    "Gestión de presupuestos", no un proceso separado)
  - Fases de un mismo flujo (ej: "Elaborar presupuesto" y "Enviar presupuesto" son PASOS
    del proceso "Gestión de presupuestos")
  - Actividades de apoyo que no tienen responsable propio ni output independiente
  LÍMITE ESTRICTO: extrae un MÁXIMO de 10 procesos por transcripción.
  Si identificas más de 10, fusiona los más pequeños como PASOS de procesos mayores.

REGLA DE OPORTUNIDADES (OBLIGATORIA): Solo extrae una "oportunidad" si hay un punto de dolor o
beneficio mencionado EXPLÍCITAMENTE en la transcripción. No generes oportunidades genéricas de
digitalización o automatización sin respaldo en una queja, pérdida o beneficio concreto citado.

Reglas generales:
- engine: "captacion"=ventas/onboarding | "entrega"=producción/fulfillment | "soporte"=back-office/admin
- layer: "external"=cara al cliente | "intermediate"=coordinación | "core"=operativo interno
- process_type: "manual" | "semi_automated" | "automated"
- confidence: "high"=dato numérico DICHO LITERALMENTE en el texto | "medium"=calculable desde datos dados | "low"=mencionado sin cifras
- transfer_method: SOLO si se menciona explícitamente cómo se transfiere la información. Si no se dice, omite el campo — NUNCA lo inventes.
- CONTRADICCIONES: usa el ÚLTIMO valor; documéntalo en extraction_notes.
- RANGOS: usa el PROMEDIO; documéntalo en extraction_notes.
- CONVERSIÓN a total_hours_week: SOLO si se dan cifras explícitas en la transcripción.
  "X h/semana" → X directamente
  "X h/mes" → round(X/4.33, 2)
  "X h/año" → round(X/52, 2)
  "N llamadas/día × M min" → round((N×M/60)×5, 2)
  "N personas × X h/día" → round(N×X×5, 2)
  Documenta el cálculo en extraction_notes.
  IMPORTANTE: al consolidar múltiples transcripciones, NO sumes horas de distintas personas — usa
  el valor más explícito mencionado para el proceso completo.
"""

# ── CALL 1: Processes only ─────────────────────────────────────────────────────

_SYSTEM_PROCESSES = "Actúa como un Arquitecto de Procesos Senior. Tu tarea es extraer procesos, pasos y flujos de datos de transcripciones de consultoría con precisión de auditoría — fidelidad absoluta, cero alucinaciones." + _SHARED_RULES

_PROMPT_PROCESSES = """Extrae SOLO los procesos de negocio de esta transcripción. Devuelve un objeto JSON con esta estructura exacta (omite campos nulos/default):

{{
  "processes": [{{
    "name": "str MÁXIMO 4 PALABRAS — verbo + objeto, ej: 'Gestión de presupuestos', 'Pedidos de materiales'",
    "description": "str <80c (solo si se describe explícitamente)",
    "engine": "captacion|entrega|soporte (solo si se puede clasificar con seguridad)",
    "layer": "external|intermediate|core (solo si se puede clasificar con seguridad)",
    "process_type": "manual|semi_automated|automated (solo si se menciona)",
    "total_hours_week": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "people_involved": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "error_rate_monthly": "número de errores/incidencias POR MES — SOLO si se menciona una cantidad de errores (ej: '5 incidencias a la semana' → 20/mes, '8% de pedidos' con volumen conocido → calcular cantidad). NO uses porcentajes directamente.",
    "avg_error_cost": "coste en EUROS POR ERROR INDIVIDUAL — SOLO si se menciona cuánto vale en dinero CADA error (ej: '65€ por incidencia', '250€ por factura afectada'). IMPORTANTE: si se menciona tiempo en minutos (ej: '40 minutos por caso'), NO lo pongas aquí — eso es duración, no coste. NUNCA uses el total mensual de pérdidas.",
    "avg_cycle_time_hours": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "frequency": "diario|semanal|mensual (solo si se menciona)",
    "volume_per_period": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "customer_wait_days": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "customer_impact_description": "str <80c (solo si se describe explícitamente)",
    "target_hours_week": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "target_people_involved": "null si no se dice — SOLO incluir si hay cifras explícitas",
    "target_process_type": "manual|semi_automated|automated (solo si se menciona)",
    "confidence": "high|medium|low",
    "steps": [{{
      "step_order": 1,
      "name": "str MÁXIMO 4 PALABRAS — verbo + objeto, ej: 'Recibir solicitud cliente', 'Validar albarán proveedor'",
      "is_bottleneck": "true solo si se menciona explícitamente como cuello de botella",
      "is_error_prone": "true solo si se mencionan errores en ese paso",
      "is_decision_point": "true solo si hay toma de decisión mencionada",
      "is_single_point_of_failure": "true solo si se menciona dependencia crítica",
      "avg_duration_minutes": "null si no se dice — SOLO incluir si hay cifras explícitas",
      "to_be_is_automated": "true solo si se menciona que se quiere automatizar",
      "to_be_is_eliminated": "true solo si se menciona que se quiere eliminar",
      "confidence": "high|medium|low",
      "persons": [{{
        "person_name": "nombre de la persona que realiza este paso — SOLO si se menciona explícitamente",
        "person_role": "rol o cargo de la persona",
        "hourly_cost": "coste en EUROS POR HORA de esta persona — SOLO si se menciona explícitamente (ej: '25€/hora', 'cobro 15€/h'). Si se menciona salario anual bruto, divide entre 1.752 horas anuales laborales. Si no se menciona ningún dato salarial, omite el campo por completo.",
        "hours_week_on_step": "horas semanales dedicadas a ESTE paso — SOLO si se dan cifras específicas para este paso",
        "is_only_person": "true si se dice que es la única persona que hace este paso"
      }}]
    }}],
    "data_flows": [{{
      "from_step_index": 0,
      "to_step_index": 1,
      "data_name": "str",
      "is_duplicate_entry": true,
      "transfer_method": "copy_paste|email|verbal|api|automatic",
      "error_risk": "low|medium|high"
    }}]
  }}],
  "extraction_notes": "str <400c"
}}

TRANSCRIPCIÓN:
---
{transcript}
---"""

# ── CALL 2a: Applications + interviews ────────────────────────────────────────

_SYSTEM_APPS = "Actúa como un Arquitecto de Procesos Senior. Tu tarea es extraer herramientas tecnológicas y entrevistados de transcripciones de consultoría con precisión de auditoría — fidelidad absoluta, cero alucinaciones." + _SHARED_RULES

_PROMPT_APPS = """Extrae SOLO aplicaciones/herramientas y entrevistados de esta transcripción. Devuelve un objeto JSON (omite campos nulos/default):

{{
  "applications": [{{
    "name": "str",
    "category": "erp|crm|communication|spreadsheet|custom|paper",
    "is_core": true,
    "monthly_cost": 0.0,
    "confidence": "high|medium|low"
  }}],
  "interviews": [{{
    "interviewee_name": "str",
    "interviewee_role": "str",
    "interview_type": "executive|operative|validation",
    "data_credibility": "high|medium|low",
    "pain_points": [{{"description": "str <80c", "impact_hours_week": "null si no se menciona", "impact_euros_month": "null si no se menciona"}}],
    "key_quotes": ["str <100c"],
    "confidence": "high|medium|low"
  }}]
}}

TRANSCRIPCIÓN:
---
{transcript}
---"""

# ── CALL 2b: Opportunities + leakages ─────────────────────────────────────────

_SYSTEM_OPPS = "Actúa como un Arquitecto de Procesos Senior. Tu tarea es extraer oportunidades de mejora y fugas de ingresos de transcripciones de consultoría con precisión de auditoría — fidelidad absoluta, cero alucinaciones." + _SHARED_RULES

_PROMPT_OPPS = """Extrae SOLO oportunidades de mejora y fugas de ingresos de esta transcripción. Devuelve un objeto JSON (omite campos nulos/default):

{{
  "opportunities": [{{
    "name": "str MÁXIMO 4 PALABRAS",
    "description": "str <80c",
    "opportunity_type": "quick_win|strategic|nice_to_have",
    "estimated_weeks": "semanas de implementación — convierte meses × 4. Omite si no hay cifra.",
    "process_name": "nombre del proceso al que aplica (omite si no aplica a uno específico)",
    "confidence": "high|medium|low",
    "investment_amount": "coste total de implementación en euros — SOLO si se menciona",
    "monthly_operational_cost": "coste mensual recurrente en euros — SOLO si se menciona",
    "annual_cost_saving": "ahorro en costes por año en euros — SOLO si se menciona",
    "annual_revenue_uplift": "incremento de ingresos por año en euros — SOLO si se menciona",
    "annual_leakage_recovered": "fugas recuperadas por año en euros — SOLO si se menciona",
    "payback_months": "meses hasta recuperar inversión — SOLO si se menciona explícitamente",
    "evidence_quotes": ["cita LITERAL del entrevistado que justifica esta oportunidad — NUNCA parafrasees, solo palabras exactas del texto. Máximo 120 chars/cita, máximo 3 citas. Omite si no hay frase explícita."]
  }}],
  "leakages": [{{
    "name": "str MÁXIMO 4 PALABRAS",
    "category": "unbilled_hours|lost_leads|lost_renewals|uncollected|unbilled_services|uncontrolled_discounts",
    "description": "str <80c",
    "monthly_amount": "REGLAS ESTRICTAS:
      1. SOLO incluir si hay pérdida/coste RECURRENTE mensual.
      2. Importe ANUAL recurrente → divide entre 12.
      3. Saldo acumulado pendiente → NO usar.
      4. Facturación perdida + margen % → usa solo pérdida de MARGEN.
      5. Sin importe claro mensual → omite el campo.",
    "evidence": "str <80c (cita textual del texto)",
    "is_recoverable": "true solo si se menciona que es recuperable",
    "confidence": "high|medium|low"
  }}]
}}

TRANSCRIPCIÓN:
---
{transcript}
---"""


def _call_claude(client: anthropic.Anthropic, system: str, prompt: str) -> dict:
    """Single Claude call with retry logic. Returns parsed dict."""
    max_retries = 6
    retry_delays = [5, 10, 20, 40, 60, 90]
    last_error: Exception | None = None

    for attempt in range(max_retries):
        try:
            message = client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=8192,
                temperature=0,
                system=system,
                messages=[{"role": "user", "content": prompt}],
            )
            break
        except anthropic.APIStatusError as e:
            if e.status_code in (529, 503):  # overloaded / service unavailable
                last_error = e
                if attempt < max_retries - 1:
                    time.sleep(retry_delays[attempt])
                    continue
            raise
    else:
        raise RuntimeError(
            "Los servidores de IA están saturados. Por favor, espera 1-2 minutos e inténtalo de nuevo."
        ) from last_error

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        lines = raw.splitlines()
        raw = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])

    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"La IA devolvió JSON inválido: {e}. Respuesta: {raw[:500]}")


def _normalize(name: str) -> str:
    """Lowercase + strip common articles/filler words for fuzzy dedup."""
    import re
    s = name.lower().strip()
    s = re.sub(r'\b(de|del|la|el|los|las|y|e|o|u|a|en|con|por|para|un|una|unos|unas)\b', '', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s


def _fill_null_fields(existing: dict, new: dict, skip_keys: set[str]) -> dict:
    """Fill null/empty fields in `existing` with non-null values from `new`."""
    for key, val in new.items():
        if key in skip_keys:
            continue
        existing_val = existing.get(key)
        if existing_val is None and val is not None:
            existing[key] = val
        elif isinstance(existing_val, list) and len(existing_val) == 0 and isinstance(val, list) and len(val) > 0:
            existing[key] = val
    return existing


def _merge_extractions(results: list[AIExtractionResult]) -> dict:
    """Merge multiple extraction results, deduplicating all entity types by normalized name.
    When a duplicate is found, fills null fields from the later occurrence instead of discarding it."""
    seen_processes: dict[str, int] = {}   # key → index in processes list
    seen_apps: dict[str, int] = {}
    seen_opps: dict[str, int] = {}
    seen_leakages: dict[str, int] = {}
    seen_interviews: set[str] = set()
    processes: list[dict] = []
    apps: list[dict] = []
    opps: list[dict] = []
    leakages: list[dict] = []
    interviews, notes = [], []

    for r in results:
        for p in r.processes:
            key = _normalize(p.name)
            d = p.model_dump(mode='json')
            if key not in seen_processes:
                seen_processes[key] = len(processes)
                processes.append(d)
            else:
                # Fill in missing fields from this occurrence
                idx = seen_processes[key]
                processes[idx] = _fill_null_fields(processes[idx], d, skip_keys={'name'})
        for a in r.applications:
            key = _normalize(a.name)
            d = a.model_dump(mode='json')
            if key not in seen_apps:
                seen_apps[key] = len(apps)
                apps.append(d)
            else:
                idx = seen_apps[key]
                apps[idx] = _fill_null_fields(apps[idx], d, skip_keys={'name'})
        for o in r.opportunities:
            key = _normalize(o.name)
            d = o.model_dump(mode='json')
            if key not in seen_opps:
                seen_opps[key] = len(opps)
                opps.append(d)
            else:
                idx = seen_opps[key]
                opps[idx] = _fill_null_fields(opps[idx], d, skip_keys={'name'})
        for l in r.leakages:
            key = _normalize(l.name)
            d = l.model_dump(mode='json')
            if key not in seen_leakages:
                seen_leakages[key] = len(leakages)
                leakages.append(d)
            else:
                idx = seen_leakages[key]
                leakages[idx] = _fill_null_fields(leakages[idx], d, skip_keys={'name'})
        for i in r.interviews:
            key = _normalize(i.interviewee_name)
            if key not in seen_interviews:
                seen_interviews.add(key)
                interviews.append(i)
        if r.extraction_notes:
            notes.append(r.extraction_notes)

    return {
        "processes": processes,
        "applications": apps,
        "opportunities": opps,
        "leakages": leakages,
        "interviews": [i.model_dump(mode='json') for i in interviews],
        "extraction_notes": " | ".join(notes) or None,
    }


CHUNK_SIZE = 22000  # chars per Claude call (leaves room for prompt + output tokens)

# ── CALL 3: Post-merge consolidation ──────────────────────────────────────────

_SYSTEM_CONSOLIDATE = "Actúa como un Arquitecto de Procesos Senior. Tu tarea es consolidar múltiples transcripciones de una misma empresa en un único flujo de trabajo maestro, con precisión de auditoría — fidelidad absoluta, cero alucinaciones." + _SHARED_RULES

_PROMPT_CONSOLIDATE = """Eres un Arquitecto de Procesos Senior consolidando múltiples reuniones de la misma empresa
en un único flujo de trabajo maestro. Cruza la información de todas las transcripciones para rellenar
vacíos, pero SOLO con datos reales presentes en los textos. Cero alucinaciones.

Consolida la lista siguiente con estas reglas ESTRICTAS y devuelve ÚNICAMENTE el JSON resultante:

REGLA 1 — FUSIONAR semánticos: Si dos o más procesos son el mismo con nombres distintos, fusiónalo en uno.
  Toma el nombre más descriptivo. Rellena campos null con valores del otro. Combina steps sin duplicar.
  Ejemplos de fusiones necesarias:
  - "Gestión de presupuestos" + "Elaboración de presupuestos" + "Presupuestación" → un solo proceso
  - "Planificación de obra" + "Consolidación parte semanal" → "Planificación y seguimiento de obras"
  - "Gestión de compras" + "Pedidos de materiales" + "Proceso de compras" → un solo proceso

REGLA 2 — ABSORBER sub-procesos: Si un proceso es claramente un PASO de otro, conviértelo en paso del padre.
  Solo si el proceso padre existe en la lista.
  Ejemplos:
  - "Visita y registro de presupuesto" → paso de "Gestión de presupuestos"
  - "Firma de presupuesto" → paso de "Gestión de presupuestos"
  - "Emisión de facturas" → paso de "Cierre de obra y facturación"
  - "Carga de albaranes en ContaPlus" → paso de "Gestión contable" o proceso de back-office

REGLA 3 — LÍMITE: El resultado final debe tener MÁXIMO 12 procesos distintos.

REGLA 4 — CONSERVAR datos: Al fusionar, NO pierdas ningún campo numérico (horas, costes, errores).
  Si dos versiones tienen valores distintos para el mismo campo, usa el más específico (el que más información da).

REGLA 5 — NO inventar: No añadas datos que no estén en los procesos originales.

Devuelve ÚNICAMENTE este JSON (sin texto fuera):
{{"processes": [ ... ]}}

PROCESOS A CONSOLIDAR:
{processes_json}
"""


def _consolidate_processes(client: anthropic.Anthropic, processes: list[dict]) -> list[dict]:
    """Final semantic consolidation pass: merges duplicates and absorbs sub-processes."""
    if len(processes) <= 6:
        return processes  # nothing to consolidate

    processes_json = json.dumps(processes, ensure_ascii=False, indent=2)
    prompt = _PROMPT_CONSOLIDATE.format(processes_json=processes_json)

    try:
        result = _call_claude(client, _SYSTEM_CONSOLIDATE, prompt)
        consolidated = result.get("processes", [])
        if isinstance(consolidated, list) and len(consolidated) > 0:
            return consolidated
    except Exception:
        pass  # If consolidation fails, return original list

    return processes


def _split_text(text: str, max_chars: int = CHUNK_SIZE) -> list[str]:
    """
    Split a large text into chunks of at most max_chars characters.
    Tries to break at timestamp markers (00:00:00), then at double newlines,
    then at single newlines, to avoid cutting mid-sentence.
    """
    if len(text) <= max_chars:
        return [text]

    import re
    # Find all good split points: timestamps like 00:01:25 or 1:25:00
    timestamp_pattern = re.compile(r'\n\n+\d{1,2}:\d{2}:\d{2}')
    chunks: list[str] = []
    start = 0

    while start < len(text):
        end = start + max_chars
        if end >= len(text):
            chunks.append(text[start:])
            break

        # 1. Try to split at a timestamp boundary within the last 5,000 chars
        search_start = max(start, end - 5000)
        match = None
        for m in timestamp_pattern.finditer(text, search_start, end):
            match = m  # keep the last one before `end`
        if match:
            split_at = match.start()
        else:
            # 2. Try double newline
            split_at = text.rfind('\n\n', start + max_chars // 2, end)
            if split_at == -1:
                # 3. Try single newline
                split_at = text.rfind('\n', start + max_chars // 2, end)
            if split_at == -1:
                # 4. Hard cut
                split_at = end

        chunks.append(text[start:split_at].strip())
        start = split_at

    return [c for c in chunks if c.strip()]


def extract_from_transcripts(transcripts: list[str]) -> AIExtractionResult:
    """
    Handles multiple transcripts of any size.
    Splits each transcript that exceeds CHUNK_SIZE into sub-chunks,
    processes all chunks independently and merges the results.
    """
    # Break every transcript into chunks that fit within CHUNK_SIZE
    chunks: list[str] = []
    for i, t in enumerate(transcripts):
        sub = _split_text(t.strip(), CHUNK_SIZE)
        if len(transcripts) > 1:
            # Label each chunk so the AI knows which meeting it belongs to
            for j, s in enumerate(sub):
                label = f"--- TRANSCRIPCIÓN {i + 1}" + (f" (parte {j + 1})" if len(sub) > 1 else "") + " ---"
                chunks.append(f"{label}\n{s}")
        else:
            for j, s in enumerate(sub):
                if len(sub) > 1:
                    chunks.append(f"--- Parte {j + 1} de {len(sub)} ---\n{s}")
                else:
                    chunks.append(s)

    if len(chunks) == 1:
        return extract_from_transcript(chunks[0])

    # Process each chunk and merge results
    results: list[AIExtractionResult] = []
    for chunk in chunks:
        results.append(extract_from_transcript(chunk))

    merged = _merge_extractions(results)

    # Final semantic consolidation: merge duplicate/sub-process items Claude missed
    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    _sanitize(merged)
    merged["processes"] = _consolidate_processes(client, merged.get("processes", []))
    _sanitize(merged)

    try:
        return AIExtractionResult(**merged)
    except ValidationError as e:
        raise ValueError(
            f"La IA devolvió datos con formato inesperado al mergear: {e.errors()[0].get('msg', '')}."
        ) from e


def extract_from_transcript(transcript: str) -> AIExtractionResult:
    """
    Three sequential Claude calls to stay within output token limits:
    - Call 1: processes + steps + data_flows
    - Call 2a: applications + interviews
    - Call 2b: opportunities + leakages
    Results are merged into a single AIExtractionResult.
    """
    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)

    data1 = _call_claude(client, _SYSTEM_PROCESSES, _PROMPT_PROCESSES.format(transcript=transcript))
    data2a = _call_claude(client, _SYSTEM_APPS, _PROMPT_APPS.format(transcript=transcript))
    data2b = _call_claude(client, _SYSTEM_OPPS, _PROMPT_OPPS.format(transcript=transcript))

    _sanitize(data1)
    _sanitize(data2a)
    _sanitize(data2b)

    notes1 = data1.pop("extraction_notes", None) or ""
    notes2a = data2a.pop("extraction_notes", None) or ""
    notes2b = data2b.pop("extraction_notes", None) or ""
    merged_notes = " | ".join(n for n in [notes1, notes2a, notes2b] if n).strip(" |") or None

    merged = {
        "processes": data1.get("processes", []),
        "applications": data2a.get("applications", []),
        "opportunities": data2b.get("opportunities", []),
        "leakages": data2b.get("leakages", []),
        "interviews": data2a.get("interviews", []),
        "extraction_notes": merged_notes,
    }

    try:
        return AIExtractionResult(**merged)
    except ValidationError as e:
        raise ValueError(
            f"La IA devolvió datos con formato inesperado: {e.errors()[0].get('msg', '')}. Por favor, intenta de nuevo."
        ) from e
