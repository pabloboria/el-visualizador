"""
Crea una empresa demo completa via API:
  Inmobiliaria Costa Verde S.L.
  - 3 procesos con pasos, personas y flujos de datos
  - 3 fugas de ingreso
  - 3 oportunidades con ROI
  - 1 solapamiento entre procesos
  - Usuario cliente listo para login
"""
import json
import urllib.request
import urllib.parse

BASE = "http://localhost:8000/api"

def call(method, path, data=None, token=None):
    url = BASE + path
    body = json.dumps(data).encode() if data else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read())
    except urllib.error.HTTPError as e:
        err = e.read().decode()
        print(f"  ERROR {e.code} {method} {path}: {err[:200]}")
        return None

# ── 1. Login admin ─────────────────────────────────────────────────────────────
print("1. Login admin...")
auth = call("POST", "/auth/login", {"email": "admin@apralize.com", "password": "admin123"})
if not auth:
    print("FATAL: no se pudo hacer login. ¿Está el backend corriendo?")
    exit(1)
token = auth["access_token"]
print("   OK")

# ── 2. Empresa ─────────────────────────────────────────────────────────────────
print("2. Creando empresa...")
company = call("POST", "/companies", {
    "name": "Inmobiliaria Costa Verde S.L.",
    "sector": "Inmobiliaria",
    "employees_count": 22,
    "annual_revenue": 2800000,
    "location": "Valencia",
    "contact_name": "Alejandro Ruiz",
    "contact_role": "Gerente General",
    "contact_email": "alejandro@costaverde.es",
    "contact_phone": "+34 963 214 785",
    "notes": "Inmobiliaria familiar fundada en 2003. Opera en Valencia y provincia. Mezcla de venta, alquiler y gestión de comunidades."
}, token)
company_id = company["id"]
print(f"   ID: {company_id}")

# ── 3. Diagnóstico ─────────────────────────────────────────────────────────────
print("3. Creando diagnóstico...")
diag = call("POST", "/diagnostics", {
    "company_id": company_id,
    "name": "Diagnóstico Operacional 2026",
    "status": "completed",
    "start_date": "2026-01-15",
    "end_date": "2026-02-28",
    "executive_summary": (
        "Inmobiliaria Costa Verde opera con 22 personas pero consume el equivalente a 4,2 FTE "
        "en trabajo manual y burocrático que podría automatizarse. Identificamos 3 procesos "
        "críticos con un coste anual de ineficiencia de 142.000€ y fugas de ingreso de 97.200€/año. "
        "Las oportunidades de mejora se concentran en la captación de leads (respuesta lenta = "
        "pérdida del 35% de leads), la gestión de visitas (coordinación 100% manual) y el cierre "
        "de operaciones (firma analógica con 8 días de demora media). El ROI proyectado de las "
        "3 mejoras prioritarias supera el 380% en el primer año."
    ),
    "opening_hook": "El 35% de los leads que contactan a Costa Verde no reciben respuesta en menos de 4 horas. En el mercado inmobiliario actual, eso equivale a perder 3 de cada 8 ventas potenciales.",
    "mandate_description": (
        "Analizamos los 3 procesos operativos clave de Costa Verde — captación de leads, "
        "gestión de visitas y cierre de operaciones — a través de 6 entrevistas con gerencia, "
        "agentes comerciales y el equipo administrativo. El objetivo: identificar dónde se "
        "pierden tiempo, dinero y clientes."
    ),
    "total_inefficiency_cost": 142000,
    "total_savings_potential": 98000,
    "total_revenue_leakage": 97200,
    "presentation_steps": [
        {"id": "1", "type": "hook",        "title": "El Dato",               "order": 1},
        {"id": "2", "type": "mandate",     "title": "Qué analizamos",        "order": 2},
        {"id": "3", "type": "ops_canvas",  "title": "Mapa operacional",      "order": 3},
        {"id": "4", "type": "process",     "title": "Captación de leads",    "order": 4},
        {"id": "5", "type": "process",     "title": "Gestión de visitas",    "order": 5},
        {"id": "6", "type": "heatmap",     "title": "Análisis de personas",  "order": 6},
        {"id": "7", "type": "leakages",    "title": "Fugas de ingreso",      "order": 7},
        {"id": "8", "type": "errors",      "title": "Cascada de errores",    "order": 8},
        {"id": "9", "type": "simulator",   "title": "Simulador ROI",         "order": 9},
        {"id": "10","type": "money_slide", "title": "Money Slide",           "order": 10},
        {"id": "11","type": "close",       "title": "Cierre",                "order": 11},
    ]
}, token)
diag_id = diag["id"]
print(f"   ID: {diag_id}")

# ── 4. PROCESO 1: Captación de leads ───────────────────────────────────────────
print("4. Proceso 1: Captación de leads...")
p1 = call("POST", f"/diagnostics/{diag_id}/processes", {
    "name": "Captación y cualificación de leads",
    "description": "Recepción, primer contacto y cualificación de clientes potenciales",
    "engine": "captacion",
    "layer": "external",
    "process_type": "manual",
    "frequency": "diario",
    "volume_per_period": 12,
    "total_hours_week": 28,
    "people_involved": 4,
    "error_rate_monthly": 18,
    "avg_error_cost": 3200,
    "avg_cycle_time_hours": 6,
    "customer_wait_days": 0.25,
    "customer_impact_description": "35% abandona si no recibe respuesta en 4h",
    "target_hours_week": 6,
    "target_people_involved": 2,
    "target_error_rate_monthly": 3,
    "target_cycle_time_hours": 0.5,
    "target_process_type": "semi_automated",
    "is_priority": True,
    "priority_order": 1
}, token)
p1_id = p1["id"]

# Pasos
steps_p1 = []
for s in [
    {"step_order":1,"name":"Lead entra por web / Idealista / WhatsApp","is_decision_point":False,"avg_duration_minutes":0,"to_be_is_automated":True,"to_be_duration_minutes":0},
    {"step_order":2,"name":"Agente revisa bandeja de entrada manualmente","is_bottleneck":True,"is_error_prone":True,"avg_duration_minutes":45,"wait_time_minutes":240,"to_be_is_automated":True,"to_be_duration_minutes":2},
    {"step_order":3,"name":"Anotar lead en Excel de seguimiento","is_error_prone":True,"avg_duration_minutes":10,"to_be_is_eliminated":True},
    {"step_order":4,"name":"Llamar al lead para cualificar","avg_duration_minutes":20,"to_be_is_manual":True,"to_be_duration_minutes":15},
    {"step_order":5,"name":"¿Lead cualificado?","is_decision_point":True,"avg_duration_minutes":5,"to_be_is_automated":True,"to_be_duration_minutes":1},
    {"step_order":6,"name":"Asignar agente y crear ficha en sistema","is_error_prone":True,"avg_duration_minutes":15,"to_be_is_automated":True,"to_be_duration_minutes":2},
]:
    r = call("POST", f"/processes/{p1_id}/steps", {**s, "process_id": p1_id}, token)
    steps_p1.append(r["id"])

# Personas
for person in [
    {"step_id": steps_p1[1], "person_name": "Sara López",    "person_role": "Agente comercial", "hourly_cost": 15, "hours_week_on_step": 8},
    {"step_id": steps_p1[2], "person_name": "Sara López",    "person_role": "Agente comercial", "hourly_cost": 15, "hours_week_on_step": 3},
    {"step_id": steps_p1[3], "person_name": "Miguel Torres", "person_role": "Agente comercial", "hourly_cost": 15, "hours_week_on_step": 6},
    {"step_id": steps_p1[5], "person_name": "Carlos Vega",   "person_role": "Coordinador",      "hourly_cost": 18, "hours_week_on_step": 4, "is_only_person": True},
]:
    call("POST", f"/steps/{person['step_id']}/persons", {k:v for k,v in person.items() if k != "step_id"}, token)

# Flujos
for flow in [
    {"from_step_id": steps_p1[0], "to_step_id": steps_p1[1], "data_name": "Consulta entrante", "transfer_method": "email", "is_manual_transfer": True, "error_risk": "high", "latency_hours": 4},
    {"from_step_id": steps_p1[1], "to_step_id": steps_p1[2], "data_name": "Datos del lead", "transfer_method": "copy_paste", "is_manual_transfer": True, "is_duplicate_entry": True, "error_risk": "high", "latency_hours": 0.5},
    {"from_step_id": steps_p1[3], "to_step_id": steps_p1[4], "data_name": "Resultado cualificación", "transfer_method": "verbal", "is_manual_transfer": True, "error_risk": "medium", "latency_hours": 1},
]:
    call("POST", f"/processes/{p1_id}/data-flows", flow, token)

print(f"   ID: {p1_id} — 6 pasos, 4 personas, 3 flujos")

# ── 5. PROCESO 2: Gestión de visitas ───────────────────────────────────────────
print("5. Proceso 2: Gestión de visitas...")
p2 = call("POST", f"/diagnostics/{diag_id}/processes", {
    "name": "Gestión y coordinación de visitas",
    "description": "Programación, confirmación y seguimiento de visitas a inmuebles",
    "engine": "entrega",
    "layer": "intermediate",
    "process_type": "manual",
    "frequency": "diario",
    "volume_per_period": 8,
    "total_hours_week": 22,
    "people_involved": 5,
    "error_rate_monthly": 12,
    "avg_error_cost": 850,
    "avg_cycle_time_hours": 48,
    "target_hours_week": 5,
    "target_people_involved": 2,
    "target_error_rate_monthly": 2,
    "target_cycle_time_hours": 4,
    "target_process_type": "semi_automated",
    "is_priority": True,
    "priority_order": 2
}, token)
p2_id = p2["id"]

steps_p2 = []
for s in [
    {"step_order":1,"name":"Recibir solicitud de visita","avg_duration_minutes":5,"to_be_is_automated":True,"to_be_duration_minutes":0},
    {"step_order":2,"name":"Consultar disponibilidad del agente por teléfono","is_bottleneck":True,"avg_duration_minutes":20,"to_be_is_automated":True,"to_be_duration_minutes":2},
    {"step_order":3,"name":"Confirmar visita por WhatsApp/llamada al cliente","is_error_prone":True,"avg_duration_minutes":15,"to_be_is_automated":True,"to_be_duration_minutes":1},
    {"step_order":4,"name":"Registrar en agenda compartida (Excel)","is_error_prone":True,"is_single_point_of_failure":True,"avg_duration_minutes":10,"to_be_is_automated":True,"to_be_duration_minutes":0},
    {"step_order":5,"name":"Realizar la visita","avg_duration_minutes":60,"to_be_is_manual":True,"to_be_duration_minutes":60},
    {"step_order":6,"name":"Registrar feedback en ficha de cliente","is_error_prone":True,"avg_duration_minutes":20,"to_be_is_automated":True,"to_be_duration_minutes":3},
]:
    r = call("POST", f"/processes/{p2_id}/steps", {**s, "process_id": p2_id}, token)
    steps_p2.append(r["id"])

for person in [
    {"step_id": steps_p2[1], "person_name": "Carlos Vega",   "person_role": "Coordinador",       "hourly_cost": 18, "hours_week_on_step": 6, "is_only_person": True},
    {"step_id": steps_p2[2], "person_name": "Carlos Vega",   "person_role": "Coordinador",       "hourly_cost": 18, "hours_week_on_step": 4},
    {"step_id": steps_p2[3], "person_name": "Carlos Vega",   "person_role": "Coordinador",       "hourly_cost": 18, "hours_week_on_step": 3},
    {"step_id": steps_p2[4], "person_name": "Sara López",    "person_role": "Agente comercial",  "hourly_cost": 15, "hours_week_on_step": 8},
    {"step_id": steps_p2[5], "person_name": "Miguel Torres", "person_role": "Agente comercial",  "hourly_cost": 15, "hours_week_on_step": 4},
]:
    call("POST", f"/steps/{person['step_id']}/persons", {k:v for k,v in person.items() if k != "step_id"}, token)

for flow in [
    {"from_step_id": steps_p2[0], "to_step_id": steps_p2[1], "data_name": "Solicitud de visita", "transfer_method": "verbal", "is_manual_transfer": True, "error_risk": "medium", "latency_hours": 2},
    {"from_step_id": steps_p2[1], "to_step_id": steps_p2[2], "data_name": "Slot confirmado", "transfer_method": "verbal", "is_manual_transfer": True, "error_risk": "high", "latency_hours": 1},
    {"from_step_id": steps_p2[4], "to_step_id": steps_p2[5], "data_name": "Notas de visita", "transfer_method": "copy_paste", "is_manual_transfer": True, "is_duplicate_entry": True, "error_risk": "medium", "latency_hours": 24},
]:
    call("POST", f"/processes/{p2_id}/data-flows", flow, token)

print(f"   ID: {p2_id} — 6 pasos, 5 personas, 3 flujos")

# ── 6. PROCESO 3: Cierre de operaciones ────────────────────────────────────────
print("6. Proceso 3: Cierre de operaciones...")
p3 = call("POST", f"/diagnostics/{diag_id}/processes", {
    "name": "Cierre y firma de operaciones",
    "description": "Proceso de negociación, preparación de documentación y firma ante notario",
    "engine": "entrega",
    "layer": "core",
    "process_type": "manual",
    "frequency": "semanal",
    "volume_per_period": 3,
    "total_hours_week": 18,
    "people_involved": 4,
    "error_rate_monthly": 4,
    "avg_error_cost": 2800,
    "avg_cycle_time_hours": 192,
    "target_hours_week": 8,
    "target_people_involved": 2,
    "target_error_rate_monthly": 0.5,
    "target_cycle_time_hours": 48,
    "target_process_type": "semi_automated",
    "is_priority": False,
    "priority_order": 3
}, token)
p3_id = p3["id"]

steps_p3 = []
for s in [
    {"step_order":1,"name":"Negociación de precio y condiciones","avg_duration_minutes":120,"to_be_is_manual":True,"to_be_duration_minutes":90},
    {"step_order":2,"name":"Preparar contrato de arras en Word","is_error_prone":True,"avg_duration_minutes":90,"to_be_is_automated":True,"to_be_duration_minutes":10},
    {"step_order":3,"name":"Enviar por email y esperar firma manuscrita","is_bottleneck":True,"avg_duration_minutes":30,"wait_time_minutes":5760,"to_be_is_automated":True,"to_be_duration_minutes":5},
    {"step_order":4,"name":"Recoger contrato firmado físicamente","is_bottleneck":True,"is_single_point_of_failure":True,"avg_duration_minutes":60,"to_be_is_eliminated":True},
    {"step_order":5,"name":"Coordinar con notario y banco","is_error_prone":True,"avg_duration_minutes":45,"to_be_is_manual":True,"to_be_duration_minutes":30},
    {"step_order":6,"name":"Escritura y firma ante notario","avg_duration_minutes":90,"to_be_is_manual":True,"to_be_duration_minutes":60},
    {"step_order":7,"name":"Actualizar CRM y archivar documentación","is_error_prone":True,"avg_duration_minutes":30,"to_be_is_automated":True,"to_be_duration_minutes":3},
]:
    r = call("POST", f"/processes/{p3_id}/steps", {**s, "process_id": p3_id}, token)
    steps_p3.append(r["id"])

for person in [
    {"step_id": steps_p3[0], "person_name": "Alejandro Ruiz",  "person_role": "Gerente",          "hourly_cost": 35, "hours_week_on_step": 4},
    {"step_id": steps_p3[1], "person_name": "Ana Morales",     "person_role": "Administrativa",   "hourly_cost": 14, "hours_week_on_step": 5, "is_only_person": True},
    {"step_id": steps_p3[2], "person_name": "Ana Morales",     "person_role": "Administrativa",   "hourly_cost": 14, "hours_week_on_step": 2},
    {"step_id": steps_p3[3], "person_name": "Ana Morales",     "person_role": "Administrativa",   "hourly_cost": 14, "hours_week_on_step": 3, "is_only_person": True},
    {"step_id": steps_p3[4], "person_name": "Alejandro Ruiz",  "person_role": "Gerente",          "hourly_cost": 35, "hours_week_on_step": 2},
    {"step_id": steps_p3[6], "person_name": "Ana Morales",     "person_role": "Administrativa",   "hourly_cost": 14, "hours_week_on_step": 2},
]:
    call("POST", f"/steps/{person['step_id']}/persons", {k:v for k,v in person.items() if k != "step_id"}, token)

for flow in [
    {"from_step_id": steps_p3[1], "to_step_id": steps_p3[2], "data_name": "Contrato borrador", "transfer_method": "email", "is_manual_transfer": True, "error_risk": "medium", "latency_hours": 0.5},
    {"from_step_id": steps_p3[2], "to_step_id": steps_p3[3], "data_name": "Contrato firmado", "transfer_method": "email", "is_manual_transfer": True, "error_risk": "high", "latency_hours": 96},
    {"from_step_id": steps_p3[5], "to_step_id": steps_p3[6], "data_name": "Escritura notarial", "transfer_method": "copy_paste", "is_manual_transfer": True, "is_duplicate_entry": True, "error_risk": "low", "latency_hours": 2},
]:
    call("POST", f"/processes/{p3_id}/data-flows", flow, token)

print(f"   ID: {p3_id} — 7 pasos, 4 personas, 3 flujos")

# ── 7. Fugas de ingreso ────────────────────────────────────────────────────────
print("7. Fugas de ingreso...")
for leakage in [
    {
        "name": "Leads perdidos por respuesta lenta",
        "category": "lost_leads",
        "description": "35% de leads no responden tras esperar más de 4h sin contacto",
        "monthly_amount": 4200,
        "annual_amount": 50400,
        "evidence": "Sara (agente): pierde 4-5 leads/semana. Ticket medio operación: 6.800€ comisión.",
        "is_recoverable": True,
        "recovery_percentage": 70
    },
    {
        "name": "Visitas canceladas sin aviso",
        "category": "lost_leads",
        "description": "15% de visitas se cancelan sin reagendar por falta de seguimiento automatizado",
        "monthly_amount": 1900,
        "annual_amount": 22800,
        "evidence": "Carlos (coordinador): 1-2 cancelaciones/día que no se reagendan nunca",
        "is_recoverable": True,
        "recovery_percentage": 60
    },
    {
        "name": "Demora en firma = pérdida de operaciones",
        "category": "lost_leads",
        "description": "8 días de ciclo de firma analógica: 2 operaciones/trimestre se caen por cambio de decisión",
        "monthly_amount": 2000,
        "annual_amount": 24000,
        "evidence": "Alejandro: 8 operaciones perdidas en 2025 en fase de arras. Media comisión: 6.000€",
        "is_recoverable": True,
        "recovery_percentage": 50
    },
]:
    call("POST", f"/diagnostics/{diag_id}/leakages", leakage, token)
print("   3 fugas creadas (97.200€/año)")

# ── 8. Oportunidades ───────────────────────────────────────────────────────────
print("8. Oportunidades y ROI...")

opp1 = call("POST", f"/diagnostics/{diag_id}/opportunities", {
    "name": "CRM con respuesta automática de leads",
    "description": "CRM (HubSpot o similar) con respuesta automática en <5 min y cualificación por formulario",
    "opportunity_type": "quick_win",
    "engine": "captacion",
    "impact_score": 10,
    "effort_score": 3,
    "estimated_weeks": 3,
    "process_id": p1_id,
    "status": "identified",
    "priority_order": 1
}, token)
if opp1:
    call("POST", f"/opportunities/{opp1['id']}/roi", {
        "hours_saved_week": 18,
        "hourly_cost_profile": 15,
        "opportunities_recovered_monthly": 12,
        "avg_opportunity_value": 3200,
        "productive_hours_freed_week": 12,
        "value_per_freed_hour": 80,
        "annual_leakage_recovered": 35280,
        "investment_amount": 4800,
        "monthly_operational_cost": 120
    }, token)

opp2 = call("POST", f"/diagnostics/{diag_id}/opportunities", {
    "name": "Agenda digital con confirmaciones automáticas",
    "description": "App de gestión de visitas con slots online, confirmación automática y recordatorios",
    "opportunity_type": "quick_win",
    "engine": "entrega",
    "impact_score": 8,
    "effort_score": 2,
    "estimated_weeks": 2,
    "process_id": p2_id,
    "status": "identified",
    "priority_order": 2
}, token)
if opp2:
    call("POST", f"/opportunities/{opp2['id']}/roi", {
        "hours_saved_week": 14,
        "hourly_cost_profile": 16,
        "errors_reduced_monthly": 10,
        "avg_error_cost": 850,
        "annual_leakage_recovered": 13680,
        "investment_amount": 2400,
        "monthly_operational_cost": 80
    }, token)

opp3 = call("POST", f"/diagnostics/{diag_id}/opportunities", {
    "name": "Firma digital de contratos",
    "description": "Implementar firma digital (Signaturit o DocuSign) para eliminar la recogida física",
    "opportunity_type": "quick_win",
    "engine": "entrega",
    "impact_score": 9,
    "effort_score": 2,
    "estimated_weeks": 1,
    "process_id": p3_id,
    "status": "identified",
    "priority_order": 3
}, token)
if opp3:
    call("POST", f"/opportunities/{opp3['id']}/roi", {
        "hours_saved_week": 8,
        "hourly_cost_profile": 20,
        "errors_reduced_monthly": 3,
        "avg_error_cost": 2800,
        "annual_leakage_recovered": 12000,
        "investment_amount": 1200,
        "monthly_operational_cost": 50
    }, token)

print("   3 oportunidades creadas")

# ── 9. Solapamiento ────────────────────────────────────────────────────────────
print("9. Solapamiento...")
call("POST", f"/diagnostics/{diag_id}/overlaps", {
    "process_a_id": p1_id,
    "process_b_id": p2_id,
    "overlap_type": "data_overlap",
    "description": "Agentes y coordinador registran datos del cliente en Excel por separado (CRM vs agenda)",
    "combined_hours_week": 6,
    "combined_annual_cost": 4680
}, token)
print("   1 solapamiento creado")

# ── 10. Usuario cliente ────────────────────────────────────────────────────────
print("10. Usuario cliente...")
client = call("POST", "/auth/register", {
    "email": "alejandro@costaverde.es",
    "password": "cliente123",
    "full_name": "Alejandro Ruiz",
    "role": "client",
    "company_id": company_id
}, token)
if client:
    print("   Email:    alejandro@costaverde.es")
    print("   Password: cliente123")
else:
    print("   (ya existia o hubo error)")

print("\n✅ Listo!")
print(f"   Empresa: Inmobiliaria Costa Verde S.L.")
print(f"   Diagnóstico: Diagnóstico Operacional 2026")
print(f"   3 procesos | 19 pasos | 9 flujos | 3 fugas | 3 oportunidades")
print(f"   Login cliente: alejandro@costaverde.es / cliente123")
