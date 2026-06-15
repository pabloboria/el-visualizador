"""Añade personas, flujos, fugas, oportunidades y overlap a la empresa ya creada."""
import json, urllib.request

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
        print(f"  ERR {e.code} {method} {path}: {err[:150]}")
        return None

auth = call("POST", "/auth/login", {"email": "admin@apralize.com", "password": "admin123"})
token = auth["access_token"]

DIAG = "5f9a9483-e282-4b89-9bdd-7b4e2205afe0"
P1   = "761ecf9c-6136-49b3-b3a4-e0b8fd0ee046"
P2   = "ceb86387-82e7-4b2a-b109-4ca7a4e483ec"
P3   = "19766b64-7753-4495-99c7-dc8cdf159c72"

# Paso IDs P1
S1 = ["6fd8612b-77c4-4c0d-9c2e-e5f467dbb8e1","4d8c81ed-68fa-479d-a307-49f849715762",
      "069719b2-40a3-4989-b645-fe9644c51339","32c17431-4495-45da-8938-e44ecbba7d0c",
      "538ac308-049a-466b-be2d-7a41b83875ca","aafa1730-35e2-4cf0-91e5-af4ef9bdd8cb"]
# Paso IDs P2
S2 = ["1b9027cb-2f20-4a42-a3ba-ba1e49b37284","81df9826-969f-4c8e-b582-b8555e12ea3f",
      "82cc88dc-cd0f-4c45-9964-5c052eb75657","9ae84970-eae4-4af3-8d96-9fa003f20231",
      "bf693054-be48-4d1a-bf53-7a9a9f935d4e","4b250361-58d6-4994-971e-0127f482174e"]
# Paso IDs P3
S3 = ["27ff4932-0e2b-434f-9cef-24e932f37c00","6f952003-c7b7-4496-b88f-8728b5db144e",
      "e202d351-cc34-481c-bede-97963614f1d3","559ccbcf-9311-40ac-89fb-e2e40f10a0ff",
      "e7118d6f-d3f5-4495-8538-c297dbfa0185","02c883dd-815b-4fe7-bfba-69113a62b5ef",
      "d7b62b96-8428-46f7-b91e-935f1393ea5a"]

# ── Personas P1 ──────────────────────────────────────────────────────────────
print("Personas P1...")
for step_id, name, role, cost, hrs, only in [
    (S1[1],"Sara López",   "Agente comercial",15,8,False),
    (S1[2],"Sara López",   "Agente comercial",15,3,False),
    (S1[3],"Miguel Torres","Agente comercial",15,6,False),
    (S1[5],"Carlos Vega",  "Coordinador",     18,4,True),
]:
    r = call("POST",f"/steps/{step_id}/persons",{"step_id":step_id,"person_name":name,"person_role":role,"hourly_cost":cost,"hours_week_on_step":hrs,"is_only_person":only},token)
    print("  OK" if r else "  FAIL")

# ── Flujos P1 ────────────────────────────────────────────────────────────────
print("Flujos P1...")
for f,t,name,method,dup,risk,lat in [
    (S1[0],S1[1],"Consulta entrante","email",False,"high",4),
    (S1[1],S1[2],"Datos del lead","copy_paste",True,"high",0.5),
    (S1[3],S1[4],"Resultado cualificación","verbal",False,"medium",1),
]:
    r = call("POST",f"/processes/{P1}/data-flows",{"process_id":P1,"from_step_id":f,"to_step_id":t,"data_name":name,"transfer_method":method,"is_manual_transfer":True,"is_duplicate_entry":dup,"error_risk":risk,"latency_hours":lat},token)
    print("  OK" if r else "  FAIL")

# ── Personas P2 ──────────────────────────────────────────────────────────────
print("Personas P2...")
for step_id, name, role, cost, hrs, only in [
    (S2[1],"Carlos Vega",  "Coordinador",     18,6,True),
    (S2[2],"Carlos Vega",  "Coordinador",     18,4,False),
    (S2[3],"Carlos Vega",  "Coordinador",     18,3,False),
    (S2[4],"Sara López",   "Agente comercial",15,8,False),
    (S2[5],"Miguel Torres","Agente comercial",15,4,False),
]:
    r = call("POST",f"/steps/{step_id}/persons",{"step_id":step_id,"person_name":name,"person_role":role,"hourly_cost":cost,"hours_week_on_step":hrs,"is_only_person":only},token)
    print("  OK" if r else "  FAIL")

# ── Flujos P2 ────────────────────────────────────────────────────────────────
print("Flujos P2...")
for f,t,name,method,dup,risk,lat in [
    (S2[0],S2[1],"Solicitud de visita","verbal",False,"medium",2),
    (S2[1],S2[2],"Slot confirmado","verbal",False,"high",1),
    (S2[4],S2[5],"Notas de visita","copy_paste",True,"medium",24),
]:
    r = call("POST",f"/processes/{P2}/data-flows",{"process_id":P2,"from_step_id":f,"to_step_id":t,"data_name":name,"transfer_method":method,"is_manual_transfer":True,"is_duplicate_entry":dup,"error_risk":risk,"latency_hours":lat},token)
    print("  OK" if r else "  FAIL")

# ── Personas P3 ──────────────────────────────────────────────────────────────
print("Personas P3...")
for step_id, name, role, cost, hrs, only in [
    (S3[0],"Alejandro Ruiz","Gerente",       35,4,False),
    (S3[1],"Ana Morales",   "Administrativa",14,5,True),
    (S3[2],"Ana Morales",   "Administrativa",14,2,False),
    (S3[3],"Ana Morales",   "Administrativa",14,3,True),
    (S3[4],"Alejandro Ruiz","Gerente",       35,2,False),
    (S3[6],"Ana Morales",   "Administrativa",14,2,False),
]:
    r = call("POST",f"/steps/{step_id}/persons",{"step_id":step_id,"person_name":name,"person_role":role,"hourly_cost":cost,"hours_week_on_step":hrs,"is_only_person":only},token)
    print("  OK" if r else "  FAIL")

# ── Flujos P3 ────────────────────────────────────────────────────────────────
print("Flujos P3...")
for f,t,name,method,dup,risk,lat in [
    (S3[1],S3[2],"Contrato borrador","email",False,"medium",0.5),
    (S3[2],S3[3],"Contrato firmado","email",False,"high",96),
    (S3[5],S3[6],"Escritura notarial","copy_paste",True,"low",2),
]:
    r = call("POST",f"/processes/{P3}/data-flows",{"process_id":P3,"from_step_id":f,"to_step_id":t,"data_name":name,"transfer_method":method,"is_manual_transfer":True,"is_duplicate_entry":dup,"error_risk":risk,"latency_hours":lat},token)
    print("  OK" if r else "  FAIL")

# ── Fugas ────────────────────────────────────────────────────────────────────
print("Fugas de ingreso...")
for lg in [
    {"diagnostic_id":DIAG,"name":"Leads perdidos por respuesta lenta","category":"lost_leads","description":"35% de leads no responden tras esperar más de 4h sin contacto","monthly_amount":4200,"annual_amount":50400,"evidence":"Sara: pierde 4-5 leads/semana. Comisión media: 6.800€","is_recoverable":True,"recovery_percentage":70},
    {"diagnostic_id":DIAG,"name":"Visitas canceladas sin reagendar","category":"lost_leads","description":"15% de visitas se cancelan sin seguimiento automatizado","monthly_amount":1900,"annual_amount":22800,"evidence":"Carlos: 1-2 cancelaciones/día sin reagendar","is_recoverable":True,"recovery_percentage":60},
    {"diagnostic_id":DIAG,"name":"Demora en firma — operaciones caídas","category":"lost_leads","description":"8 días de ciclo de firma analógica pierde 2 operaciones/trimestre","monthly_amount":2000,"annual_amount":24000,"evidence":"Alejandro: 8 operaciones perdidas en 2025 en fase de arras","is_recoverable":True,"recovery_percentage":50},
]:
    r = call("POST",f"/diagnostics/{DIAG}/leakages",lg,token)
    print("  OK" if r else "  FAIL")

# ── Oportunidades + ROI ───────────────────────────────────────────────────────
print("Oportunidades...")
opp1 = call("POST",f"/diagnostics/{DIAG}/opportunities",{"diagnostic_id":DIAG,"name":"CRM con respuesta automática de leads","description":"CRM (HubSpot) con respuesta automática en <5 min y cualificación por formulario","opportunity_type":"quick_win","engine":"captacion","impact_score":10,"effort_score":3,"estimated_weeks":3,"process_id":P1,"status":"identified","priority_order":1},token)
if opp1:
    call("PUT",f"/opportunities/{opp1['id']}/roi",{"hours_saved_week":18,"hourly_cost_profile":15,"opportunities_recovered_monthly":12,"avg_opportunity_value":3200,"productive_hours_freed_week":12,"value_per_freed_hour":80,"annual_leakage_recovered":35280,"investment_amount":4800,"monthly_operational_cost":120},token)
    print("  opp1 OK")

opp2 = call("POST",f"/diagnostics/{DIAG}/opportunities",{"diagnostic_id":DIAG,"name":"Agenda digital con confirmaciones automáticas","description":"App de visitas con slots online, confirmación y recordatorios automáticos","opportunity_type":"quick_win","engine":"entrega","impact_score":8,"effort_score":2,"estimated_weeks":2,"process_id":P2,"status":"identified","priority_order":2},token)
if opp2:
    call("POST",f"/opportunities/{opp2['id']}/roi",{"hours_saved_week":14,"hourly_cost_profile":16,"errors_reduced_monthly":10,"avg_error_cost":850,"annual_leakage_recovered":13680,"investment_amount":2400,"monthly_operational_cost":80},token)
    print("  opp2 OK")

opp3 = call("POST",f"/diagnostics/{DIAG}/opportunities",{"diagnostic_id":DIAG,"name":"Firma digital de contratos","description":"Signaturit o DocuSign para eliminar recogida física y reducir ciclo de 8 a 1 día","opportunity_type":"quick_win","engine":"entrega","impact_score":9,"effort_score":2,"estimated_weeks":1,"process_id":P3,"status":"identified","priority_order":3},token)
if opp3:
    call("POST",f"/opportunities/{opp3['id']}/roi",{"hours_saved_week":8,"hourly_cost_profile":20,"errors_reduced_monthly":3,"avg_error_cost":2800,"annual_leakage_recovered":12000,"investment_amount":1200,"monthly_operational_cost":50},token)
    print("  opp3 OK")

# ── Overlap ───────────────────────────────────────────────────────────────────
print("Overlap...")
r = call("POST",f"/diagnostics/{DIAG}/overlaps",{"diagnostic_id":DIAG,"process_a_id":P1,"process_b_id":P2,"overlap_type":"data_overlap","description":"Agentes y coordinador registran datos del cliente en Excel por separado","combined_hours_week":6,"combined_annual_cost":4680},token)
print("  OK" if r else "  FAIL")

print("\n✅ Reparación completa!")
print("   Login cliente: alejandro@costaverde.es / cliente123")
