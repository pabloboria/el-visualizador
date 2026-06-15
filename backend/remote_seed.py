"""Crea Inmobiliaria Costa Verde en la API remota via curl subprocess."""
import subprocess, json, sys

BASE = "https://api-test.apralize.com/d/ky4t9qabc7ve2n/api"

def call(method, path, data=None, token=None):
    cmd = ["curl", "-s", "-X", method, BASE + path, "-H", "Content-Type: application/json"]
    if token:
        cmd += ["-H", f"Authorization: Bearer {token}"]
    if data:
        cmd += ["-d", json.dumps(data, ensure_ascii=False)]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    try:
        r = json.loads(result.stdout)
        if "detail" in r and "id" not in r:
            print(f"  ERR {method} {path}: {r['detail']}")
            return None
        return r
    except:
        print(f"  PARSE ERR: {result.stdout[:200]}")
        return None

# Login
auth = call("POST", "/auth/login", {"email": "admin@apralize.com", "password": "admin123"})
token = auth["access_token"]
print("Login OK")

# Empresa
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
    "notes": "Inmobiliaria familiar fundada en 2003. Opera en Valencia y provincia."
}, token)
CO = company["id"]
print(f"Empresa: {CO}")

# Diagnóstico
diag = call("POST", "/diagnostics", {
    "company_id": CO,
    "name": "Diagnóstico Operacional 2026",
    "status": "completed",
    "start_date": "2026-01-15",
    "end_date": "2026-02-28",
    "executive_summary": "Costa Verde consume 4,2 FTE en trabajo manual automatizable. 3 procesos críticos con 142.000€ de coste anual de ineficiencia y 97.200€ en fugas de ingreso. ROI proyectado superior al 380% en el primer año con 3 Quick Wins.",
    "opening_hook": "El 35% de los leads que contactan a Costa Verde no reciben respuesta en menos de 4 horas. En el mercado inmobiliario actual, eso equivale a perder 3 de cada 8 ventas potenciales.",
    "mandate_description": "Analizamos los 3 procesos clave de Costa Verde — captación de leads, gestión de visitas y cierre de operaciones — a través de 6 entrevistas con gerencia, agentes y equipo administrativo.",
    "total_inefficiency_cost": 142000,
    "total_savings_potential": 98000,
    "total_revenue_leakage": 97200,
    "presentation_steps": [
        {"id":"1","type":"hook","title":"El Dato","order":1},
        {"id":"2","type":"mandate","title":"Qué analizamos","order":2},
        {"id":"3","type":"ops_canvas","title":"Mapa operacional","order":3},
        {"id":"4","type":"process","title":"Captación de leads","order":4},
        {"id":"5","type":"process","title":"Gestión de visitas","order":5},
        {"id":"6","type":"heatmap","title":"Análisis de personas","order":6},
        {"id":"7","type":"leakages","title":"Fugas de ingreso","order":7},
        {"id":"8","type":"errors","title":"Cascada de errores","order":8},
        {"id":"9","type":"simulator","title":"Simulador ROI","order":9},
        {"id":"10","type":"money_slide","title":"Money Slide","order":10},
        {"id":"11","type":"close","title":"Cierre","order":11},
    ]
}, token)
DI = diag["id"]
print(f"Diagnóstico: {DI}")

def create_process(data):
    return call("POST", f"/diagnostics/{DI}/processes", data, token)

def create_step(pid, data):
    return call("POST", f"/processes/{pid}/steps", {**data, "process_id": pid}, token)

def create_person(sid, data):
    return call("POST", f"/steps/{sid}/persons", {**data, "step_id": sid}, token)

def create_flow(pid, data):
    return call("POST", f"/processes/{pid}/data-flows", {**data, "process_id": pid}, token)

# ── Proceso 1: Captación de leads ─────────────────────────────────────────────
p1 = create_process({
    "name": "Captación y cualificación de leads",
    "description": "Recepción, primer contacto y cualificación de clientes potenciales",
    "engine": "captacion", "layer": "external", "process_type": "manual",
    "frequency": "diario", "volume_per_period": 12, "total_hours_week": 28,
    "people_involved": 4, "error_rate_monthly": 18, "avg_error_cost": 3200,
    "avg_cycle_time_hours": 6, "customer_wait_days": 0.25,
    "customer_impact_description": "35% abandona si no recibe respuesta en 4h",
    "target_hours_week": 6, "target_people_involved": 2,
    "target_error_rate_monthly": 3, "target_cycle_time_hours": 0.5,
    "target_process_type": "semi_automated", "is_priority": True, "priority_order": 1
})
P1 = p1["id"]
print(f"  P1: {P1}")

s1 = [
    create_step(P1, {"step_order":1,"name":"Lead entra por web / Idealista / WhatsApp","avg_duration_minutes":0,"to_be_is_automated":True,"to_be_duration_minutes":0}),
    create_step(P1, {"step_order":2,"name":"Agente revisa bandeja de entrada manualmente","is_bottleneck":True,"is_error_prone":True,"avg_duration_minutes":45,"wait_time_minutes":240,"to_be_is_automated":True,"to_be_duration_minutes":2}),
    create_step(P1, {"step_order":3,"name":"Anotar lead en Excel de seguimiento","is_error_prone":True,"avg_duration_minutes":10,"to_be_is_eliminated":True}),
    create_step(P1, {"step_order":4,"name":"Llamar al lead para cualificar","avg_duration_minutes":20,"to_be_is_manual":True,"to_be_duration_minutes":15}),
    create_step(P1, {"step_order":5,"name":"Lead cualificado?","is_decision_point":True,"avg_duration_minutes":5,"to_be_is_automated":True,"to_be_duration_minutes":1}),
    create_step(P1, {"step_order":6,"name":"Asignar agente y crear ficha en sistema","is_error_prone":True,"avg_duration_minutes":15,"to_be_is_automated":True,"to_be_duration_minutes":2}),
]
s1_ids = [s["id"] for s in s1]

for sid, name, role, cost, hrs, only in [
    (s1_ids[1],"Sara López","Agente comercial",15,8,False),
    (s1_ids[2],"Sara López","Agente comercial",15,3,False),
    (s1_ids[3],"Miguel Torres","Agente comercial",15,6,False),
    (s1_ids[5],"Carlos Vega","Coordinador",18,4,True),
]:
    create_person(sid, {"person_name":name,"person_role":role,"hourly_cost":cost,"hours_week_on_step":hrs,"is_only_person":only})

for f,t,name,method,dup,risk,lat in [
    (s1_ids[0],s1_ids[1],"Consulta entrante","email",False,"high",4),
    (s1_ids[1],s1_ids[2],"Datos del lead","copy_paste",True,"high",0.5),
    (s1_ids[3],s1_ids[4],"Resultado cualificación","verbal",False,"medium",1),
]:
    create_flow(P1, {"from_step_id":f,"to_step_id":t,"data_name":name,"transfer_method":method,"is_manual_transfer":True,"is_duplicate_entry":dup,"error_risk":risk,"latency_hours":lat})

print("  P1 completo")

# ── Proceso 2: Gestión de visitas ─────────────────────────────────────────────
p2 = create_process({
    "name": "Gestión y coordinación de visitas",
    "description": "Programación, confirmación y seguimiento de visitas a inmuebles",
    "engine": "entrega", "layer": "intermediate", "process_type": "manual",
    "frequency": "diario", "volume_per_period": 8, "total_hours_week": 22,
    "people_involved": 5, "error_rate_monthly": 12, "avg_error_cost": 850,
    "avg_cycle_time_hours": 48, "target_hours_week": 5, "target_people_involved": 2,
    "target_error_rate_monthly": 2, "target_cycle_time_hours": 4,
    "target_process_type": "semi_automated", "is_priority": True, "priority_order": 2
})
P2 = p2["id"]
print(f"  P2: {P2}")

s2 = [
    create_step(P2, {"step_order":1,"name":"Recibir solicitud de visita","avg_duration_minutes":5,"to_be_is_automated":True,"to_be_duration_minutes":0}),
    create_step(P2, {"step_order":2,"name":"Consultar disponibilidad del agente por teléfono","is_bottleneck":True,"avg_duration_minutes":20,"to_be_is_automated":True,"to_be_duration_minutes":2}),
    create_step(P2, {"step_order":3,"name":"Confirmar visita por WhatsApp al cliente","is_error_prone":True,"avg_duration_minutes":15,"to_be_is_automated":True,"to_be_duration_minutes":1}),
    create_step(P2, {"step_order":4,"name":"Registrar en agenda compartida (Excel)","is_error_prone":True,"is_single_point_of_failure":True,"avg_duration_minutes":10,"to_be_is_automated":True,"to_be_duration_minutes":0}),
    create_step(P2, {"step_order":5,"name":"Realizar la visita","avg_duration_minutes":60,"to_be_is_manual":True,"to_be_duration_minutes":60}),
    create_step(P2, {"step_order":6,"name":"Registrar feedback en ficha de cliente","is_error_prone":True,"avg_duration_minutes":20,"to_be_is_automated":True,"to_be_duration_minutes":3}),
]
s2_ids = [s["id"] for s in s2]

for sid, name, role, cost, hrs, only in [
    (s2_ids[1],"Carlos Vega","Coordinador",18,6,True),
    (s2_ids[2],"Carlos Vega","Coordinador",18,4,False),
    (s2_ids[3],"Carlos Vega","Coordinador",18,3,False),
    (s2_ids[4],"Sara López","Agente comercial",15,8,False),
    (s2_ids[5],"Miguel Torres","Agente comercial",15,4,False),
]:
    create_person(sid, {"person_name":name,"person_role":role,"hourly_cost":cost,"hours_week_on_step":hrs,"is_only_person":only})

for f,t,name,method,dup,risk,lat in [
    (s2_ids[0],s2_ids[1],"Solicitud de visita","verbal",False,"medium",2),
    (s2_ids[1],s2_ids[2],"Slot confirmado","verbal",False,"high",1),
    (s2_ids[4],s2_ids[5],"Notas de visita","copy_paste",True,"medium",24),
]:
    create_flow(P2, {"from_step_id":f,"to_step_id":t,"data_name":name,"transfer_method":method,"is_manual_transfer":True,"is_duplicate_entry":dup,"error_risk":risk,"latency_hours":lat})

print("  P2 completo")

# ── Proceso 3: Cierre de operaciones ──────────────────────────────────────────
p3 = create_process({
    "name": "Cierre y firma de operaciones",
    "description": "Negociación, preparación de documentación y firma ante notario",
    "engine": "entrega", "layer": "core", "process_type": "manual",
    "frequency": "semanal", "volume_per_period": 3, "total_hours_week": 18,
    "people_involved": 4, "error_rate_monthly": 4, "avg_error_cost": 2800,
    "avg_cycle_time_hours": 192, "target_hours_week": 8, "target_people_involved": 2,
    "target_error_rate_monthly": 0.5, "target_cycle_time_hours": 48,
    "target_process_type": "semi_automated", "is_priority": False, "priority_order": 3
})
P3 = p3["id"]
print(f"  P3: {P3}")

s3 = [
    create_step(P3, {"step_order":1,"name":"Negociación de precio y condiciones","avg_duration_minutes":120,"to_be_is_manual":True,"to_be_duration_minutes":90}),
    create_step(P3, {"step_order":2,"name":"Preparar contrato de arras en Word","is_error_prone":True,"avg_duration_minutes":90,"to_be_is_automated":True,"to_be_duration_minutes":10}),
    create_step(P3, {"step_order":3,"name":"Enviar por email y esperar firma manuscrita","is_bottleneck":True,"avg_duration_minutes":30,"wait_time_minutes":5760,"to_be_is_automated":True,"to_be_duration_minutes":5}),
    create_step(P3, {"step_order":4,"name":"Recoger contrato firmado físicamente","is_bottleneck":True,"is_single_point_of_failure":True,"avg_duration_minutes":60,"to_be_is_eliminated":True}),
    create_step(P3, {"step_order":5,"name":"Coordinar con notario y banco","is_error_prone":True,"avg_duration_minutes":45,"to_be_is_manual":True,"to_be_duration_minutes":30}),
    create_step(P3, {"step_order":6,"name":"Escritura y firma ante notario","avg_duration_minutes":90,"to_be_is_manual":True,"to_be_duration_minutes":60}),
    create_step(P3, {"step_order":7,"name":"Actualizar CRM y archivar documentación","is_error_prone":True,"avg_duration_minutes":30,"to_be_is_automated":True,"to_be_duration_minutes":3}),
]
s3_ids = [s["id"] for s in s3]

for sid, name, role, cost, hrs, only in [
    (s3_ids[0],"Alejandro Ruiz","Gerente",35,4,False),
    (s3_ids[1],"Ana Morales","Administrativa",14,5,True),
    (s3_ids[2],"Ana Morales","Administrativa",14,2,False),
    (s3_ids[3],"Ana Morales","Administrativa",14,3,True),
    (s3_ids[4],"Alejandro Ruiz","Gerente",35,2,False),
    (s3_ids[6],"Ana Morales","Administrativa",14,2,False),
]:
    create_person(sid, {"person_name":name,"person_role":role,"hourly_cost":cost,"hours_week_on_step":hrs,"is_only_person":only})

for f,t,name,method,dup,risk,lat in [
    (s3_ids[1],s3_ids[2],"Contrato borrador","email",False,"medium",0.5),
    (s3_ids[2],s3_ids[3],"Contrato firmado","email",False,"high",96),
    (s3_ids[5],s3_ids[6],"Escritura notarial","copy_paste",True,"low",2),
]:
    create_flow(P3, {"from_step_id":f,"to_step_id":t,"data_name":name,"transfer_method":method,"is_manual_transfer":True,"is_duplicate_entry":dup,"error_risk":risk,"latency_hours":lat})

print("  P3 completo")

# ── Fugas ─────────────────────────────────────────────────────────────────────
for lg in [
    {"diagnostic_id":DI,"name":"Leads perdidos por respuesta lenta","category":"lost_leads","description":"35% de leads no responden tras esperar más de 4h sin contacto","monthly_amount":4200,"annual_amount":50400,"evidence":"Sara: pierde 4-5 leads/semana. Comisión media operación: 6.800€","is_recoverable":True,"recovery_percentage":70},
    {"diagnostic_id":DI,"name":"Visitas canceladas sin reagendar","category":"lost_leads","description":"15% de visitas se cancelan sin seguimiento automatizado","monthly_amount":1900,"annual_amount":22800,"evidence":"Carlos: 1-2 cancelaciones/día sin reagendar nunca","is_recoverable":True,"recovery_percentage":60},
    {"diagnostic_id":DI,"name":"Demora en firma — operaciones caídas","category":"lost_leads","description":"8 días de ciclo analógico pierde 2 operaciones/trimestre por cambio de decisión","monthly_amount":2000,"annual_amount":24000,"evidence":"Alejandro: 8 operaciones perdidas en 2025 en fase de arras. Media comisión: 6.000€","is_recoverable":True,"recovery_percentage":50},
]:
    r = call("POST", f"/diagnostics/{DI}/leakages", lg, token)
    print("  Fuga OK" if r else "  Fuga FAIL")

# ── Oportunidades + ROI ───────────────────────────────────────────────────────
for opp_data, roi_data in [
    (
        {"diagnostic_id":DI,"name":"CRM con respuesta automática de leads","description":"CRM (HubSpot) con respuesta automática en menos de 5 min y cualificación por formulario","opportunity_type":"quick_win","engine":"captacion","impact_score":10,"effort_score":3,"estimated_weeks":3,"process_id":P1,"status":"identified","priority_order":1},
        {"hours_saved_week":18,"hourly_cost_profile":15,"opportunities_recovered_monthly":12,"avg_opportunity_value":3200,"productive_hours_freed_week":12,"value_per_freed_hour":80,"annual_leakage_recovered":35280,"investment_amount":4800,"monthly_operational_cost":120}
    ),
    (
        {"diagnostic_id":DI,"name":"Agenda digital con confirmaciones automáticas","description":"App de visitas con slots online, confirmación y recordatorios automáticos","opportunity_type":"quick_win","engine":"entrega","impact_score":8,"effort_score":2,"estimated_weeks":2,"process_id":P2,"status":"identified","priority_order":2},
        {"hours_saved_week":14,"hourly_cost_profile":16,"errors_reduced_monthly":10,"avg_error_cost":850,"annual_leakage_recovered":13680,"investment_amount":2400,"monthly_operational_cost":80}
    ),
    (
        {"diagnostic_id":DI,"name":"Firma digital de contratos","description":"Signaturit o DocuSign para eliminar recogida física y reducir ciclo de 8 a 1 día","opportunity_type":"quick_win","engine":"entrega","impact_score":9,"effort_score":2,"estimated_weeks":1,"process_id":P3,"status":"identified","priority_order":3},
        {"hours_saved_week":8,"hourly_cost_profile":20,"errors_reduced_monthly":3,"avg_error_cost":2800,"annual_leakage_recovered":12000,"investment_amount":1200,"monthly_operational_cost":50}
    ),
]:
    opp = call("POST", f"/diagnostics/{DI}/opportunities", opp_data, token)
    if opp:
        call("PUT", f"/opportunities/{opp['id']}/roi", roi_data, token)
        print(f"  Oportunidad OK: {opp_data['name'][:40]}")

# ── Overlap ───────────────────────────────────────────────────────────────────
call("POST", f"/diagnostics/{DI}/overlaps", {
    "diagnostic_id": DI, "process_a_id": P1, "process_b_id": P2,
    "overlap_type": "data_overlap",
    "description": "Agentes y coordinador registran datos del cliente en Excel por separado",
    "combined_hours_week": 6, "combined_annual_cost": 4680
}, token)
print("  Overlap OK")

# ── Usuario cliente ────────────────────────────────────────────────────────────
client = call("POST", "/auth/register", {
    "email": "alejandro@costaverde.es", "password": "cliente123",
    "full_name": "Alejandro Ruiz", "role": "client", "company_id": CO
}, token)
print(f"  Cliente: {'OK' if client else 'ya existia'}")

print("\n✅ Listo en API remota!")
print("   Login: alejandro@costaverde.es / cliente123")
