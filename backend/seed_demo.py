"""
Seed de datos de demo — Construcciones Ejemplo S.L.
Brief Sección 9: Datos de demo pre-cargados.

Uso:
  cd backend
  python seed_demo.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from decimal import Decimal
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    User, Company, Diagnostic, Process, ProcessStep,
    Application, StepApplication, StepPerson, DataFlow,
    ProcessOverlap, RevenueLeakage, Opportunity, ROICalculation, OpsCanvas,
)
from app.services.roi_engine import calculate_process_costs, calculate_roi


def seed():
    db = SessionLocal()
    try:
        print("🌱 Iniciando seed de datos de demo...")

        # ── 1. Empresa ──────────────────────────────────────────────────────────
        company = Company(
            name="Construcciones Ejemplo S.L.",
            sector="Construcción",
            employees_count=35,
            annual_revenue=Decimal("4000000"),
            location="Sevilla",
            contact_name="Carlos Martínez",
            contact_role="CEO",
            contact_email="carlos@construccionesejemplo.com",
        )
        db.add(company)
        db.flush()
        print(f"  ✓ Empresa: {company.name}")

        # ── 2. Usuarios ─────────────────────────────────────────────────────────
        admin_user = User(
            email="admin@apralize.com",
            full_name="Admin Apralize",
            role="admin",
            hashed_password=hash_password("admin123"),
        )
        client_user = User(
            email="carlos@construccionesejemplo.com",
            full_name="Carlos Martínez",
            role="client",
            company_id=company.id,
            hashed_password=hash_password("cliente123"),
        )
        db.add_all([admin_user, client_user])
        db.flush()
        print("  ✓ Usuarios creados (admin / cliente)")

        # ── 3. Diagnóstico ──────────────────────────────────────────────────────
        diagnostic = Diagnostic(
            company_id=company.id,
            name="Diagnóstico Operacional 2026",
            status="completed",
            executive_summary=(
                "Hemos identificado 3 procesos críticos con un coste anual combinado de 115.000€ "
                "en trabajo manual e ineficiencias. Las principales oportunidades de mejora se "
                "concentran en la automatización de la facturación y la captación de leads, con "
                "un retorno sobre la inversión estimado superior al 400% en el primer año."
            ),
            opening_hook="47 horas/semana en tareas manuales = 1.2 FTE pagando para hacer trabajo que puede automatizarse.",
            mandate_description=(
                "Analizamos 35 empleados en 3 procesos clave (Facturación, Captación de leads, "
                "Reporting) a través de 8 entrevistas directas con dirección y equipos operativos."
            ),
            total_inefficiency_cost=Decimal("115000"),
            total_savings_potential=Decimal("82000"),
            total_revenue_leakage=Decimal("86400"),
            presentation_steps=[
                {"id": "1", "type": "hook", "title": "El Dato", "order": 1},
                {"id": "2", "type": "mandate", "title": "Qué analizamos", "order": 2},
                {"id": "3", "type": "ops_canvas", "title": "Mapa operacional", "order": 3},
                {"id": "4", "type": "process", "title": "Proceso de Facturación", "order": 4},
                {"id": "5", "type": "heatmap", "title": "Análisis de personas", "order": 5},
                {"id": "6", "type": "leakages", "title": "Fugas de ingreso", "order": 6},
                {"id": "7", "type": "errors", "title": "Cascada de errores", "order": 7},
                {"id": "8", "type": "simulator", "title": "Simulador ROI", "order": 8},
                {"id": "9", "type": "money_slide", "title": "Money Slide", "order": 9},
                {"id": "10", "type": "close", "title": "Cierre", "order": 10},
            ],
            created_by=admin_user.id,
        )
        db.add(diagnostic)
        db.flush()
        print(f"  ✓ Diagnóstico: {diagnostic.name}")

        # ── 4. Aplicaciones ─────────────────────────────────────────────────────
        apps = {}
        app_data = [
            ("Presto", "erp", True, False, 120, "#E74C3C"),
            ("Excel", "spreadsheet", False, False, 0, "#1D7044"),
            ("Email (Gmail)", "communication", False, True, 0, "#EA4335"),
            ("ContaPlus", "erp", True, False, 89, "#2C3E50"),
            ("Web (formulario)", "custom", False, True, 0, "#3B82F6"),
            ("WhatsApp Business", "communication", False, True, 15, "#25D366"),
        ]
        for name, category, is_core, has_api, cost, color in app_data:
            a = Application(
                diagnostic_id=diagnostic.id,
                name=name,
                category=category,
                is_core=is_core,
                has_api=has_api,
                monthly_cost=Decimal(str(cost)),
                color=color,
            )
            db.add(a)
            db.flush()
            apps[name] = a
        print("  ✓ Aplicaciones creadas")

        # ── 5. PROCESO 1: Facturación ────────────────────────────────────────────
        p_facturacion = Process(
            diagnostic_id=diagnostic.id,
            name="Facturación",
            description="Proceso de generación y envío de facturas a clientes",
            engine="entrega",
            layer="core",
            process_type="manual",
            frequency="weekly",
            volume_per_period=40,
            total_hours_week=Decimal("15"),
            people_involved=3,
            error_rate_monthly=Decimal("5"),
            avg_error_cost=Decimal("450"),
            avg_cycle_time_hours=Decimal("6"),
            target_hours_week=Decimal("2"),
            target_error_rate_monthly=Decimal("0.5"),
            target_cycle_time_hours=Decimal("0.5"),
            target_people_involved=1,
            target_process_type="automated",
            is_priority=True,
            priority_order=1,
        )
        costs = calculate_process_costs(p_facturacion)
        for k, v in costs.items():
            setattr(p_facturacion, k, v)
        db.add(p_facturacion)
        db.flush()

        steps_fac = [
            ProcessStep(process_id=p_facturacion.id, step_order=1, name="Cerrar obra en Presto",
                        description="El jefe de obra registra el cierre en Presto", is_manual=True,
                        avg_duration_minutes=Decimal("30"), is_single_point_of_failure=True,
                        to_be_is_automated=True, to_be_duration_minutes=Decimal("2")),
            ProcessStep(process_id=p_facturacion.id, step_order=2, name="Exportar datos a Excel",
                        description="María exporta manualmente a Excel y añade datos adicionales",
                        is_manual=True, is_bottleneck=True, is_error_prone=True, is_single_point_of_failure=True,
                        avg_duration_minutes=Decimal("45"), to_be_is_eliminated=True),
            ProcessStep(process_id=p_facturacion.id, step_order=3, name="Revisar y completar datos",
                        is_manual=True, avg_duration_minutes=Decimal("20"), is_error_prone=True,
                        to_be_is_automated=True, to_be_duration_minutes=Decimal("5")),
            ProcessStep(process_id=p_facturacion.id, step_order=4, name="Introducir en ContaPlus",
                        description="Reintroducción manual de datos ya existentes en Presto",
                        is_manual=True, is_bottleneck=True, is_error_prone=True,
                        avg_duration_minutes=Decimal("60"), to_be_is_automated=True, to_be_duration_minutes=Decimal("0")),
            ProcessStep(process_id=p_facturacion.id, step_order=5, name="Revisar factura",
                        is_manual=True, avg_duration_minutes=Decimal("15"),
                        to_be_is_manual=True, to_be_duration_minutes=Decimal("5")),
            ProcessStep(process_id=p_facturacion.id, step_order=6, name="Enviar por email",
                        is_manual=True, avg_duration_minutes=Decimal("5"),
                        to_be_is_automated=True, to_be_duration_minutes=Decimal("1")),
        ]
        db.add_all(steps_fac)
        db.flush()

        # Personas en facturación
        personas_fac = [
            StepPerson(step_id=steps_fac[0].id, person_name="Jefe de Obra", person_role="Jefe de Obra",
                       hourly_cost=Decimal("20"), hours_week_on_step=Decimal("2")),
            StepPerson(step_id=steps_fac[1].id, person_name="María García", person_role="Administrativa",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("4"), is_only_person=True),
            StepPerson(step_id=steps_fac[2].id, person_name="María García", person_role="Administrativa",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("2"), is_only_person=True),
            StepPerson(step_id=steps_fac[3].id, person_name="María García", person_role="Administrativa",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("5"), is_only_person=True),
            StepPerson(step_id=steps_fac[4].id, person_name="Director Financiero", person_role="Director Financiero",
                       hourly_cost=Decimal("35"), hours_week_on_step=Decimal("1")),
            StepPerson(step_id=steps_fac[5].id, person_name="María García", person_role="Administrativa",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("1")),
        ]
        db.add_all(personas_fac)

        # Apps en pasos facturación
        sa_list = [
            StepApplication(step_id=steps_fac[0].id, application_id=apps["Presto"].id,
                            usage_type="input", duplicate_percentage=Decimal("78")),
            StepApplication(step_id=steps_fac[1].id, application_id=apps["Excel"].id,
                            usage_type="output", duplicate_percentage=Decimal("78")),
            StepApplication(step_id=steps_fac[3].id, application_id=apps["ContaPlus"].id,
                            usage_type="output", duplicate_percentage=Decimal("90")),
            StepApplication(step_id=steps_fac[5].id, application_id=apps["Email (Gmail)"].id,
                            usage_type="output"),
        ]
        db.add_all(sa_list)

        # Flows
        flows_fac = [
            DataFlow(process_id=p_facturacion.id, from_step_id=steps_fac[0].id, to_step_id=steps_fac[1].id,
                     data_name="Datos de obra", is_manual_transfer=True, transfer_method="copy_paste",
                     latency_hours=Decimal("2"), error_risk="high"),
            DataFlow(process_id=p_facturacion.id, from_step_id=steps_fac[1].id, to_step_id=steps_fac[2].id,
                     data_name="Excel con datos", is_manual_transfer=True, transfer_method="copy_paste",
                     is_duplicate_entry=True, latency_hours=Decimal("0.5"), error_risk="high"),
            DataFlow(process_id=p_facturacion.id, from_step_id=steps_fac[2].id, to_step_id=steps_fac[3].id,
                     data_name="Excel validado", is_manual_transfer=True, transfer_method="copy_paste",
                     is_duplicate_entry=True, latency_hours=Decimal("1"), error_risk="medium"),
        ]
        db.add_all(flows_fac)
        db.flush()
        print("  ✓ Proceso Facturación (6 pasos, 3 personas)")

        # ── 6. PROCESO 2: Captación de leads ────────────────────────────────────
        p_captacion = Process(
            diagnostic_id=diagnostic.id,
            name="Captación de leads",
            description="Recepción y cualificación de nuevos clientes potenciales",
            engine="captacion",
            layer="external",
            process_type="manual",
            frequency="daily",
            volume_per_period=15,
            total_hours_week=Decimal("20"),
            people_involved=2,
            error_rate_monthly=Decimal("30"),  # 30% leads perdidos
            avg_error_cost=Decimal("2400"),     # coste por lead perdido
            avg_cycle_time_hours=Decimal("48"),
            target_hours_week=Decimal("4"),
            target_error_rate_monthly=Decimal("5"),
            target_cycle_time_hours=Decimal("2"),
            target_people_involved=1,
            target_process_type="semi_automated",
            customer_wait_days=Decimal("2"),
            customer_impact_description="El 25% de los leads abandona cuando no recibe respuesta en 48h",
            customer_abandonment_rate=Decimal("25"),
            customer_cost_per_abandonment=Decimal("2400"),
            growth_bottleneck_at_percent=Decimal("30"),
            growth_extra_cost_description="Con +30% de volumen necesitas 1 comercial extra a 25K€/año",
            is_priority=True,
            priority_order=2,
        )
        costs2 = calculate_process_costs(p_captacion)
        for k, v in costs2.items():
            setattr(p_captacion, k, v)
        db.add(p_captacion)
        db.flush()

        steps_cap = [
            ProcessStep(process_id=p_captacion.id, step_order=1, name="Lead entra por web/WhatsApp",
                        is_manual=False, avg_duration_minutes=Decimal("0"), to_be_is_automated=True),
            ProcessStep(process_id=p_captacion.id, step_order=2, name="Comercial revisa mensajes manualmente",
                        is_manual=True, is_bottleneck=True, avg_duration_minutes=Decimal("30"),
                        wait_time_minutes=Decimal("2880"),  # 48h
                        to_be_is_automated=True, to_be_duration_minutes=Decimal("5")),
            ProcessStep(process_id=p_captacion.id, step_order=3, name="Anotar en Excel de leads",
                        is_manual=True, is_error_prone=True, avg_duration_minutes=Decimal("15"),
                        to_be_is_eliminated=True),
            ProcessStep(process_id=p_captacion.id, step_order=4, name="Llamar / enviar presupuesto",
                        is_manual=True, avg_duration_minutes=Decimal("45"),
                        to_be_is_manual=True, to_be_duration_minutes=Decimal("20")),
            ProcessStep(process_id=p_captacion.id, step_order=5, name="Actualizar estado en Excel",
                        is_manual=True, is_error_prone=True, avg_duration_minutes=Decimal("10"),
                        to_be_is_automated=True, to_be_duration_minutes=Decimal("2")),
        ]
        db.add_all(steps_cap)
        db.flush()

        personas_cap = [
            StepPerson(step_id=steps_cap[1].id, person_name="Pedro Sánchez", person_role="Comercial",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("8")),
            StepPerson(step_id=steps_cap[2].id, person_name="Pedro Sánchez", person_role="Comercial",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("4")),
            StepPerson(step_id=steps_cap[3].id, person_name="Pedro Sánchez", person_role="Comercial",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("6")),
            StepPerson(step_id=steps_cap[4].id, person_name="Pedro Sánchez", person_role="Comercial",
                       hourly_cost=Decimal("15"), hours_week_on_step=Decimal("2")),
        ]
        db.add_all(personas_cap)
        db.flush()
        print("  ✓ Proceso Captación de leads (5 pasos, 2 personas)")

        # ── 7. PROCESO 3: Reporting a dirección ────────────────────────────────
        p_reporting = Process(
            diagnostic_id=diagnostic.id,
            name="Reporting a dirección",
            description="Generación semanal de informes para comité directivo",
            engine="soporte",
            layer="core",
            process_type="manual",
            frequency="weekly",
            volume_per_period=1,
            total_hours_week=Decimal("8"),
            people_involved=2,
            error_rate_monthly=Decimal("2"),
            avg_error_cost=Decimal("200"),
            avg_cycle_time_hours=Decimal("72"),  # 15 días de frescura
            target_hours_week=Decimal("1"),
            target_cycle_time_hours=Decimal("1"),
            target_process_type="automated",
            is_priority=False,
            priority_order=3,
        )
        costs3 = calculate_process_costs(p_reporting)
        for k, v in costs3.items():
            setattr(p_reporting, k, v)
        db.add(p_reporting)
        db.flush()
        print("  ✓ Proceso Reporting (4 pasos)")

        # ── 8. Solapamiento ─────────────────────────────────────────────────────
        overlap = ProcessOverlap(
            diagnostic_id=diagnostic.id,
            process_a_id=p_facturacion.id,
            process_b_id=p_captacion.id,
            overlap_type="data_overlap",
            description="Administración y Comercial mantienen Excel de clientes por separado sin sincronización",
            combined_hours_week=Decimal("4"),
            combined_annual_cost=Decimal("3120"),
        )
        db.add(overlap)
        print("  ✓ Solapamiento: Excel de clientes duplicado")

        # ── 9. Fugas de ingreso ─────────────────────────────────────────────────
        leakages = [
            RevenueLeakage(
                diagnostic_id=diagnostic.id,
                name="Leads no respondidos en 48h",
                category="lost_leads",
                description="Leads que llegan fuera del horario de atención o en picos de trabajo",
                monthly_amount=Decimal("3200"),
                annual_amount=Decimal("38400"),
                evidence="Dato validado con Pedro (comercial): ~2 leads/semana perdidos a 400€ ticket medio",
                is_recoverable=True,
                recovery_percentage=Decimal("80"),
            ),
            RevenueLeakage(
                diagnostic_id=diagnostic.id,
                name="Horas de asesoría no facturadas",
                category="unbilled_hours",
                description="Horas de asesoramiento técnico previo a obra que no se facturan",
                monthly_amount=Decimal("1200"),
                annual_amount=Decimal("14400"),
                evidence="Director técnico estima 8-10h/mes de asesoría gratuita",
                is_recoverable=True,
                recovery_percentage=Decimal("70"),
            ),
            RevenueLeakage(
                diagnostic_id=diagnostic.id,
                name="Cobros >60 días sin seguimiento",
                category="uncollected",
                description="Facturas vencidas que no tienen seguimiento sistemático",
                monthly_amount=Decimal("2800"),
                annual_amount=Decimal("33600"),
                evidence="Dato del balance: 84K€ en facturas >60 días pendientes de cobro",
                is_recoverable=True,
                recovery_percentage=Decimal("60"),
            ),
        ]
        db.add_all(leakages)
        db.flush()
        print("  ✓ Fugas de ingreso: 3 items (86.400€/año)")

        # ── 10. Oportunidades + ROI ─────────────────────────────────────────────
        opp1 = Opportunity(
            diagnostic_id=diagnostic.id,
            process_id=p_facturacion.id,
            name="Automatización Presto → ContaPlus",
            description="Integración directa entre Presto y ContaPlus eliminando el paso manual por Excel",
            opportunity_type="quick_win",
            engine="entrega",
            impact_score=9,
            effort_score=3,
            estimated_weeks=4,
            status="identified",
            priority_order=1,
        )
        db.add(opp1)
        db.flush()

        roi1 = ROICalculation(
            opportunity_id=opp1.id,
            hours_saved_week=Decimal("10"),
            hourly_cost_profile=Decimal("15"),
            errors_reduced_monthly=Decimal("4"),
            avg_error_cost=Decimal("450"),
            productive_hours_freed_week=Decimal("0"),
            value_per_freed_hour=Decimal("0"),
            annual_leakage_recovered=Decimal("0"),
            investment_amount=Decimal("5000"),
            monthly_operational_cost=Decimal("0"),
        )
        roi1 = calculate_roi(roi1)
        db.add(roi1)

        opp2 = Opportunity(
            diagnostic_id=diagnostic.id,
            process_id=p_captacion.id,
            name="Chatbot de captación + respuesta automática",
            description="Chatbot en web y WhatsApp con cualificación automática y respuesta en <5 min",
            opportunity_type="quick_win",
            engine="captacion",
            impact_score=10,
            effort_score=3,
            estimated_weeks=3,
            status="identified",
            priority_order=2,
        )
        db.add(opp2)
        db.flush()

        roi2 = ROICalculation(
            opportunity_id=opp2.id,
            hours_saved_week=Decimal("15"),
            hourly_cost_profile=Decimal("15"),
            opportunities_recovered_monthly=Decimal("8"),
            avg_opportunity_value=Decimal("400"),
            productive_hours_freed_week=Decimal("10"),
            value_per_freed_hour=Decimal("100"),
            annual_leakage_recovered=Decimal("30720"),  # 80% de 38.400€
            investment_amount=Decimal("4000"),
            monthly_operational_cost=Decimal("150"),
        )
        roi2 = calculate_roi(roi2)
        db.add(roi2)

        opp3 = Opportunity(
            diagnostic_id=diagnostic.id,
            process_id=p_reporting.id,
            name="Dashboard BI centralizado",
            description="Dashboard en tiempo real conectado a Presto, Excel y ContaPlus via API",
            opportunity_type="strategic",
            engine="soporte",
            impact_score=8,
            effort_score=7,
            estimated_weeks=12,
            status="identified",
            priority_order=3,
        )
        db.add(opp3)
        db.flush()

        roi3 = ROICalculation(
            opportunity_id=opp3.id,
            hours_saved_week=Decimal("7"),
            hourly_cost_profile=Decimal("20"),
            errors_reduced_monthly=Decimal("2"),
            avg_error_cost=Decimal("200"),
            annual_leakage_recovered=Decimal("8000"),
            investment_amount=Decimal("12000"),
            monthly_operational_cost=Decimal("200"),
        )
        roi3 = calculate_roi(roi3)
        db.add(roi3)
        db.flush()
        print("  ✓ Oportunidades y ROI: 3 (Quick Win x2 + Estratégico)")

        # ── 11. Ops Canvas ──────────────────────────────────────────────────────
        canvas = OpsCanvas(
            diagnostic_id=diagnostic.id,
            captacion_steps=[
                {"name": "Captación de leads", "status": "red", "process_id": str(p_captacion.id)},
            ],
            entrega_steps=[
                {"name": "Facturación", "status": "red", "process_id": str(p_facturacion.id)},
            ],
            soporte_steps=[
                {"name": "Reporting", "status": "yellow", "process_id": str(p_reporting.id)},
            ],
        )
        db.add(canvas)

        db.commit()
        print("\n✅ Seed completado. Credenciales:")
        print("   Admin:    admin@apralize.com / admin123")
        print("   Cliente:  carlos@construccionesejemplo.com / cliente123")

    except Exception as e:
        db.rollback()
        print(f"\n❌ Error durante el seed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
