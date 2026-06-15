# El Visualizador — Documentación Completa

> Plataforma de diagnóstico operacional para consultores. Permite mapear procesos, cuantificar ineficiencias, analizar fugas de ingresos y simular el impacto de oportunidades de mejora.

---

## Índice

1. [Arquitectura general](#1-arquitectura-general)
2. [Autenticación y roles](#2-autenticación-y-roles)
3. [Módulo: Empresas](#3-módulo-empresas)
4. [Módulo: Diagnósticos](#4-módulo-diagnósticos)
5. [Módulo: Procesos](#5-módulo-procesos)
6. [Módulo: Pasos y personas](#6-módulo-pasos-y-personas)
7. [Módulo: Aplicaciones](#7-módulo-aplicaciones)
8. [Módulo: Flujos de datos](#8-módulo-flujos-de-datos)
9. [Módulo: Oportunidades y ROI](#9-módulo-oportunidades-y-roi)
10. [Módulo: Fugas de ingresos](#10-módulo-fugas-de-ingresos)
11. [Módulo: Solapamientos](#11-módulo-solapamientos)
12. [Módulo: Entrevistas](#12-módulo-entrevistas)
13. [Módulo: OpsCanvas](#13-módulo-opscanvas)
14. [Módulo: Importación con IA](#14-módulo-importación-con-ia)
15. [Módulo: Heatmap](#15-módulo-heatmap)
16. [Módulo: Simulador](#16-módulo-simulador)
17. [Módulo: PDF Export](#17-módulo-pdf-export)
18. [Vista cliente — Explorer](#18-vista-cliente--explorer)
19. [Fórmulas y cálculos](#19-fórmulas-y-cálculos)
20. [API — Referencia de endpoints](#20-api--referencia-de-endpoints)

---

## 1. Arquitectura general

```
Frontend (React + Vite)          Backend (FastAPI + Python)
http://localhost:5173       →    http://localhost:8000/api

PostgreSQL (puerto 5433)
anthropic API (Claude claude-sonnet-4-6)
```

**Stack frontend:** React, TypeScript, Tailwind CSS, React Flow, Recharts, Zustand
**Stack backend:** FastAPI, SQLAlchemy, PostgreSQL, Passlib (bcrypt), PyJWT, Anthropic SDK
**Auth:** JWT Bearer token, expiración 480 min

---

## 2. Autenticación y roles

### Roles
| Rol | Acceso |
|-----|--------|
| `admin` | Todo el panel administrativo + vista cliente |
| `client` | Solo vista Explorer del diagnóstico de su empresa |

### Endpoints de auth
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Login. Body: `{email, password}`. Retorna `{access_token, token_type, user}` |
| POST | `/api/auth/register` | Crear usuario. Body: `{email, password, full_name, role, company_id}` |
| GET | `/api/auth/me` | Perfil del usuario autenticado |

### Flujo de navegación post-login
- **Admin** → `/admin/companies`
- **Client** → `/client/explorer`

---

## 3. Módulo: Empresas

### Página: `/admin/companies`
Lista todas las empresas. Columnas: Nombre, Sector, Empleados, Facturación anual, Contacto.

### Página: `/admin/companies/new`
Formulario de creación. Campos:

| Campo | Tipo | Descripción |
|-------|------|-------------|
| name | texto | Nombre de la empresa |
| sector | texto | Sector de actividad |
| employees_count | número | Número de empleados |
| annual_revenue | decimal | Facturación anual en EUR |
| location | texto | Ubicación |
| website | texto | Sitio web |
| contact_name | texto | Nombre del contacto |
| contact_role | texto | Cargo del contacto |
| contact_email | email | Email del contacto |
| contact_phone | texto | Teléfono del contacto |
| notes | textarea | Notas internas |

### Página: `/admin/companies/{id}`
Vista detalle de empresa con sus diagnósticos asociados. Permite:
- Editar datos de la empresa
- Crear/gestionar diagnósticos
- Ver procesos del diagnóstico activo
- Acceder al botón **✨ Importar con IA**

---

## 4. Módulo: Diagnósticos

### Estados posibles
| Estado | Etiqueta |
|--------|----------|
| `draft` | Borrador |
| `in_progress` | En progreso |
| `completed` | Completado |
| `presented` | Presentado |

### Campos del diagnóstico

| Campo | Tipo | Descripción |
|-------|------|-------------|
| name | texto | Nombre del diagnóstico |
| status | enum | Estado (ver tabla) |
| executive_summary | textarea | Resumen ejecutivo (aparece en PDF y Explorer) |
| opening_hook | textarea | Hook de apertura para presentación |
| mandate_description | textarea | Descripción del mandato |
| start_date / end_date | fecha | Fechas del diagnóstico |

### KPIs calculados automáticamente (DiagnosticSummary)
| KPI | Cálculo | Dónde se muestra |
|-----|---------|------------------|
| `total_inefficiency_cost` | Σ costos anuales de todos los procesos | Explorer Resumen |
| `total_savings_potential` | Σ `total_annual_value` de todas las oportunidades | Explorer Resumen |
| `total_revenue_leakage` | Σ `annual_amount` de todas las fugas | Explorer Resumen |
| `processes_count` | Número de procesos | Explorer Resumen |
| `hours_week_manual` | Σ `total_hours_week` de todos los procesos | Explorer Resumen |
| `opportunities_count` | Número de oportunidades | Explorer Resumen |
| `global_dup_percent` | Promedio de `duplicate_percentage` de todas las apps en pasos | Explorer Resumen |

---

## 5. Módulo: Procesos

### Página: `/admin/diagnostics/{id}/processes/{processId}`
Editor visual completo (React Flow) con modo AS-IS / TO-BE.

### Campos del proceso

#### Clasificación
| Campo | Opciones | Descripción |
|-------|----------|-------------|
| engine | `captacion` / `entrega` / `soporte` | Motor de negocio |
| layer | `external` / `intermediate` / `core` | Capa del proceso |
| process_type | `manual` / `semi_automated` / `automated` | Tipo actual |

#### Métricas AS-IS
| Campo | Unidad | Descripción |
|-------|--------|-------------|
| frequency | texto | Frecuencia de ejecución |
| volume_per_period | número | Volumen por período |
| total_hours_week | horas | Horas manuales por semana |
| people_involved | número | Personas que participan |
| error_rate_monthly | número | Errores por mes |
| avg_error_cost | EUR | Costo promedio por error |
| avg_cycle_time_hours | horas | Tiempo de ciclo completo |
| customer_wait_days | días | Tiempo de espera del cliente |
| customer_abandonment_rate | % (0-1) | Tasa de abandono de clientes |
| customer_cost_per_abandonment | EUR | Costo por cliente abandonado |
| growth_bottleneck_at_percent | % | Volumen al que el proceso se rompe |

#### Métricas TO-BE (objetivos)
| Campo | Descripción |
|-------|-------------|
| target_hours_week | Horas objetivo tras mejora |
| target_error_rate_monthly | Errores objetivo |
| target_cycle_time_hours | Ciclo objetivo |
| target_people_involved | Personas objetivo |
| target_process_type | Tipo objetivo (semi_automated / automated) |

#### Costos calculados automáticamente
| Campo | Fórmula |
|-------|---------|
| `annual_cost_hours` | Σ(persona.hourly_cost × persona.hours_week) × 52 — fallback: total_hours_week × 15 × 52 |
| `annual_cost_errors` | error_rate_monthly × avg_error_cost × 12 |
| `total_annual_cost` | annual_cost_hours + annual_cost_errors |

---

## 6. Módulo: Pasos y personas

### Pasos (ProcessStep)

Cada proceso tiene una secuencia de pasos ordenados. En el editor visual cada paso es un nodo del grafo React Flow.

| Campo | Tipo | Descripción |
|-------|------|-------------|
| step_order | número | Posición en la secuencia |
| name | texto | Nombre del paso |
| description | textarea | Descripción |
| avg_duration_minutes | minutos | Duración promedio |
| wait_time_minutes | minutos | Tiempo de espera antes de empezar |

#### Flags AS-IS (marcan problemas)
| Flag | Qué indica |
|------|-----------|
| `is_manual` | Paso manual (no automatizado) |
| `is_decision_point` | Punto de decisión en el flujo |
| `is_bottleneck` | Cuello de botella |
| `is_error_prone` | Propenso a errores |
| `is_single_point_of_failure` | Punto único de fallo (riesgo operacional) |

#### Flags TO-BE (mejoras propuestas)
| Flag | Qué indica |
|------|-----------|
| `to_be_is_automated` | Se automatizará |
| `to_be_is_eliminated` | Se eliminará |
| `to_be_duration_minutes` | Duración objetivo |
| `to_be_description` | Descripción del estado futuro |

### Personas (StepPerson)

Asignación de personas a pasos.

| Campo | Tipo | Descripción |
|-------|------|-------------|
| person_name | texto | Nombre de la persona |
| person_role | texto | Rol o cargo |
| hourly_cost | EUR/hora | Costo por hora |
| hours_week_on_step | horas | Horas que dedica a este paso por semana |
| is_only_person | boolean | Si es la única persona que sabe hacerlo (SPOF humano) |
| notes | texto | Notas adicionales |

**Impacto en costos:** El costo anual del proceso se recalcula sumando `hourly_cost × hours_week × 52` de todas las personas en todos los pasos.

---

## 7. Módulo: Aplicaciones

Las aplicaciones se definen a nivel de diagnóstico y luego se vinculan a pasos.

### Categorías de aplicaciones
| Categoría | Descripción |
|-----------|-------------|
| `erp` | Sistema ERP |
| `crm` | Sistema CRM |
| `communication` | Herramientas de comunicación |
| `spreadsheet` | Hojas de cálculo (Excel, Sheets) |
| `custom` | Software a medida |
| `paper` | Papel / procesos sin sistema |

### Campos de aplicación
| Campo | Tipo | Descripción |
|-------|------|-------------|
| name | texto | Nombre del sistema |
| is_core | boolean | Si es sistema core del negocio |
| has_api | boolean | Si tiene API disponible (impacta en oportunidades) |
| monthly_cost | EUR | Costo mensual de licencia |
| color | hex | Color para el nodo en el grafo |

### Vinculación paso-aplicación (StepApplication)
| Campo | Opciones | Descripción |
|-------|----------|-------------|
| usage_type | `input` / `output` / `both` / `manual_entry` | Cómo se usa en el paso |
| data_entered | JSON array | Qué datos se ingresan manualmente |
| duplicate_percentage | % (0-100) | % de datos que se duplican en otro sistema |
| notes | texto | Observaciones |

**`duplicate_percentage`** alimenta el `global_dup_percent` del diagnóstico, uno de los KPIs del resumen.

---

## 8. Módulo: Flujos de datos

Representan el movimiento de datos entre pasos dentro de un proceso. Se visualizan como aristas (edges) en el grafo React Flow.

| Campo | Opciones | Descripción |
|-------|----------|-------------|
| from_step_id / to_step_id | UUID | Pasos origen y destino |
| data_name | texto | Qué dato se transfiere |
| is_manual_transfer | boolean | Si la transferencia es manual |
| is_duplicate_entry | boolean | Si los datos se reingresan |
| transfer_method | `copy_paste` / `email` / `verbal` / `api` / `automatic` | Método de transferencia |
| latency_hours | horas | Demora en la transferencia |
| error_risk | `low` / `medium` / `high` | Riesgo de error en el flujo |

Los flujos con `error_risk: high` o `is_duplicate_entry: true` se resaltan visualmente en el grafo.

---

## 9. Módulo: Oportunidades y ROI

### Tipos de oportunidades
| Tipo | Descripción |
|------|-------------|
| `quick_win` | Impacto rápido, bajo esfuerzo |
| `strategic` | Alto impacto, mayor esfuerzo |
| `nice_to_have` | Deseable pero no prioritario |

### Campos de oportunidad
| Campo | Rango | Descripción |
|-------|-------|-------------|
| name | texto | Nombre de la oportunidad |
| description | textarea | Descripción detallada |
| opportunity_type | enum | Tipo (ver tabla) |
| impact_score | 1-10 | Puntuación de impacto |
| effort_score | 1-10 | Puntuación de esfuerzo |
| estimated_weeks | número | Semanas estimadas de implementación |
| status | `identified` / `validated` / `rejected` / `implemented` | Estado |
| engine / layer | enum | Clasificación operacional |

### ROI Calculation — Inputs

| Campo | Unidad | Descripción |
|-------|--------|-------------|
| hours_saved_week | horas | Horas semanales ahorradas |
| hourly_cost_profile | EUR/hora | Costo horario del perfil afectado |
| errors_reduced_monthly | número | Errores evitados por mes |
| avg_error_cost | EUR | Costo promedio por error evitado |
| opportunities_recovered_monthly | número | Oportunidades de venta recuperadas/mes |
| avg_opportunity_value | EUR | Valor promedio por oportunidad |
| productive_hours_freed_week | horas | Horas productivas liberadas/semana |
| value_per_freed_hour | EUR | Valor EUR por hora productiva liberada |
| annual_leakage_recovered | EUR | Fuga anual recuperada |
| investment_amount | EUR | Inversión total |
| monthly_operational_cost | EUR | Costo operativo mensual tras implementación |

### ROI Calculation — Resultados calculados

| Campo | Fórmula | Descripción |
|-------|---------|-------------|
| `annual_hours_saving` | hours_saved_week × 52 | Horas anuales ahorradas |
| `annual_cost_saving` | annual_hours_saving × hourly_cost_profile | Ahorro anual en costos de personal |
| `annual_error_saving` | errors_reduced_monthly × avg_error_cost × 12 | Ahorro anual en errores |
| `annual_opportunity_value` | opportunities_recovered_monthly × avg_opportunity_value × 12 | Valor de oportunidades recuperadas |
| `annual_revenue_uplift` | productive_hours_freed_week × value_per_freed_hour × 52 | Incremento de ingresos |
| `total_annual_savings` | annual_cost_saving + annual_error_saving | Ahorro puro |
| `total_annual_value` | total_annual_savings + annual_opportunity_value + annual_revenue_uplift + annual_leakage_recovered | Valor total anual |
| `payback_months` | investment ÷ (total_annual_value ÷ 12) | Meses para recuperar inversión |
| `roi_year1_percent` | ((total_annual_value − investment) ÷ investment) × 100 | ROI del primer año |

#### Colores del payback
| Rango | Color | Significado |
|-------|-------|-------------|
| ≤ 6 meses | Verde | Excelente |
| 6-12 meses | Amarillo | Aceptable |
| > 12 meses | Rojo | A evaluar |

---

## 10. Módulo: Fugas de ingresos

### Categorías
| Categoría | Descripción |
|-----------|-------------|
| `unbilled_hours` | Horas no facturadas |
| `lost_leads` | Leads perdidos |
| `lost_renewals` | Renovaciones perdidas |
| `uncollected` | Cobros no realizados |
| `unbilled_services` | Servicios no facturados |
| `uncontrolled_discounts` | Descuentos no controlados |

### Campos de fuga
| Campo | Tipo | Descripción |
|-------|------|-------------|
| name | texto | Nombre de la fuga |
| description | textarea | Descripción |
| evidence | textarea | Evidencia que la respalda |
| monthly_amount | EUR | Importe mensual |
| annual_amount | EUR | Importe anual (= monthly × 12 si no se especifica) |
| is_recoverable | boolean | Si es recuperable |
| recovery_percentage | % (0-100) | % que se puede recuperar |

Se visualizan como gráfico de área apilada (funnel) en la pestaña Fugas del Explorer.

---

## 11. Módulo: Solapamientos

Representan redundancias entre procesos: tareas duplicadas, datos duplicados o cadenas rotas.

| Campo | Opciones | Descripción |
|-------|----------|-------------|
| process_a_id / process_b_id | UUID | Los dos procesos que se solapan |
| step_a_id / step_b_id | UUID (opcional) | Los pasos específicos |
| overlap_type | `task_overlap` / `data_overlap` / `broken_chain` | Tipo de solapamiento |
| description | textarea | Descripción del problema |
| combined_hours_week | horas | Horas perdidas por semana |
| combined_annual_cost | EUR | Costo anual del solapamiento |

---

## 12. Módulo: Entrevistas

Registro de entrevistas realizadas durante el diagnóstico.

| Campo | Opciones | Descripción |
|-------|----------|-------------|
| interviewee_name | texto | Nombre del entrevistado |
| interviewee_role | texto | Cargo |
| interviewee_department | texto | Departamento |
| interview_type | `executive` / `operative` / `validation` | Tipo de entrevista |
| interview_date | fecha | Fecha |
| duration_minutes | minutos | Duración |
| pain_points | JSON array | Lista de puntos de dolor |
| workflow_observations | textarea | Observaciones del flujo de trabajo |
| key_quotes | JSON array | Citas textuales relevantes |
| data_credibility | `high` / `medium` / `low` | Credibilidad de los datos |
| follow_up_needed | boolean | Si requiere seguimiento |
| raw_notes | textarea | Notas brutas de la entrevista |

---

## 13. Módulo: OpsCanvas

Canvas operacional del diagnóstico. Organiza los pasos macro en tres motores.

| Campo | Descripción |
|-------|-------------|
| captacion_steps | Pasos del motor de captación (JSON) |
| entrega_steps | Pasos del motor de entrega (JSON) |
| soporte_steps | Pasos del motor de soporte (JSON) |
| notes | Notas generales del canvas |

Se visualiza como uno de los slides de presentación (`ops_canvas`).

---

## 14. Módulo: Importación con IA

### Dónde está el botón
**Empresas → [selecciona empresa] → panel "Procesos" → botón ✨ Importar con IA**

### Flujo del wizard (5 pasos)

| Paso | Pantalla | Qué hace |
|------|----------|----------|
| 0 | Transcripción | El admin pega el texto de la entrevista (mín. 50 caracteres) |
| 1 | Extraer con IA | Llama a Claude claude-sonnet-4-6, espera ~20-40s, muestra los datos extraídos |
| 2 | Revisar procesos | Editar nombre, engine, layer, type, métricas por proceso |
| 3 | Revisar oportunidades y fugas | Editar oportunidades y leakages detectadas |
| 4 | Confirmar | Importa todo en una transacción atómica |

### Lo que extrae Claude de la transcripción
- **Procesos**: nombre, tipo, engine, layer, total_hours_week, people_involved, error_rate_monthly, avg_error_cost, description
- **Pasos**: nombre, duración, flags (is_bottleneck, is_error_prone, is_manual, is_single_point_of_failure)
- **Aplicaciones**: nombre, categoría, has_api, monthly_cost
- **Flujos de datos**: entre qué pasos, transfer_method, duplicate_entry, error_risk
- **Oportunidades**: nombre, tipo (quick_win/strategic), impact_score, effort_score, estimated_weeks
- **Fugas de ingresos**: nombre, categoría, monthly_amount, evidence, is_recoverable
- **Entrevista**: interviewee_name, interviewee_role, pain_points, key_quotes

### Endpoint
- `POST /api/diagnostics/{id}/ai-import/extract` — extracción, timeout 120s
- `POST /api/diagnostics/{id}/ai-import/confirm` — confirmación y creación en bulk

### Modelo y costo estimado
- **Modelo**: `claude-sonnet-4-6` (Anthropic)
- **Costo estimado**: ~$0.03-0.05 por transcripción analizada

---

## 15. Módulo: Heatmap

Matriz interactiva **Personas × Tareas**.

### Qué muestra por persona (filas)
| Métrica | Cálculo |
|---------|---------|
| Total hours/week | Σ hours_week_on_step en todos los pasos |
| Hourly cost | Configurado en StepPerson |
| Automatable % | (Σ horas en pasos marcados to_be_is_automated o to_be_is_eliminated) ÷ total_hours × 100 |
| is_only_person | Indicador de riesgo SPOF humano |

### Qué muestra por tarea (columnas)
- Nombre del paso
- Proceso al que pertenece
- Flags: `is_bottleneck`, `is_error_prone`, `is_single_point_of_failure`, `to_be_is_automated`, `to_be_is_eliminated`

### Celdas
- Valor: horas/semana que esa persona dedica a esa tarea
- Color: intensidad proporcional al valor

---

## 16. Módulo: Simulador

### Dónde se muestra
Pestaña **Simulador** en la vista Explorer del cliente.

### Controles
- **Checkboxes de oportunidades**: selecciona cuáles activar
- **Slider de crecimiento**: 0-150% — proyecta el costo si el volumen del negocio crece

### Métricas por oportunidad seleccionada
| Columna | Descripción |
|---------|-------------|
| Inversión | investment_amount |
| Ahorro anual | total_annual_savings |
| Uplift ingresos | annual_revenue_uplift |
| Fuga recuperada | annual_leakage_recovered |
| Valor total | total_annual_value |
| Payback | payback_months |

### Totales
Suma de todas las oportunidades seleccionadas + `roi_year1_percent` agregado.

### Gráfico de estrés (Stress Model)
Compara el costo manual vs automatizado al escalar el negocio:

| Curva | Fórmula |
|-------|---------|
| Costo manual | baseline × (0.65×G + 0.35×G^2.3) |
| Costo automatizado | max(baseline×0.15, baseline − annual_value) × (G^0.45) |

Donde G = growth_percent / 100.

### Gráfico 24 meses (breakeven)
Curva acumulativa mes a mes que muestra cuándo se recupera la inversión. Incluye línea de referencia en el mes de breakeven.

---

## 17. Módulo: PDF Export

### Cómo generarlo
- Botón **Exportar PDF** disponible en la vista Explorer
- Endpoint: `GET /api/diagnostics/{id}/export-pdf`

### Contenido del informe
1. **Resumen ejecutivo** — KPIs formateados en EUR
2. **Procesos** — descripción AS-IS y comparativa con TO-BE
3. **Fugas de ingresos** — desglose por categoría
4. **Oportunidades** — análisis de impacto con payback
5. Color-coding en payback: verde ≤6m, amarillo ≤12m, rojo >12m

### Tecnología
Generado server-side con **WeasyPrint** (HTML → PDF).

---

## 18. Vista cliente — Explorer

Ruta: `/client/explorer?diagnostic={id}`

Si no se pasa diagnostic en la URL, carga automáticamente el primer diagnóstico de la empresa del usuario.

### Modos especiales
| Modo | Descripción |
|------|-------------|
| **War Room** | Fullscreen sin header, para presentaciones. Toggle con botón |
| **Header Peek** | En war room, al mover el ratón arriba aparece el header brevemente |

### CostTicker
Contador animado en tiempo real que muestra el costo acumulándose por segundo:
- Fórmula: `total_inefficiency_cost ÷ (365 × 24 × 3600)` EUR/segundo

---

### Tab 1: Resumen

- **Alertas**: tarjetas de severidad (critical / high / medium / info) resaltando los problemas más graves
- **KPI Cards**:
  - Costo de ineficiencia total (Actual vs Optimizado, barra comparativa)
  - Horas/semana manuales → conversión a FTE (÷ 40)
  - Impacto de errores
  - Costo de abandono de clientes
  - % de cuello de botella al crecimiento
- **Gráfico de barras por proceso**: Coste actual vs optimizado con savings
- **Heatmap**: Personas × Tareas con métricas de automatización

---

### Tab 2: Procesos

#### Modos de visualización
| Modo | Descripción |
|------|-------------|
| Compare | AS-IS y TO-BE en pantalla dividida 50/50 |
| AS-IS | Solo el estado actual, pantalla completa |
| TO-BE | Solo el estado futuro, pantalla completa |

#### Grafo React Flow
- **Nodos**: pasos del proceso con color según tipo (manual/auto/decisión)
- **Aristas**: flujos de datos con indicadores de transfer_method, latency y error_risk
- **Selección**: clic en nodo → panel lateral con detalle del paso

#### Panel de métricas del proceso
| Métrica AS-IS | Métrica TO-BE |
|---------------|---------------|
| Horas/semana | Horas/semana objetivo |
| Personas | Personas objetivo |
| Tasa de error | Tasa de error objetivo |
| Tiempo de ciclo | Tiempo de ciclo objetivo |
| Impacto en cliente | — |
| Costo de abandono | — |
| Cuello de botella al % | — |
| Costos anuales (horas, errores) | Ahorro proyectado |

#### Race Animation (animación de carrera)
Simula la ejecución del proceso paso a paso:
- Timing basado en `avg_duration_minutes` de cada paso
- Acumula errores en tiempo real (basado en error_rate_monthly)
- Acumula abandonos de clientes (basado en customer_abandonment_rate)
- Al finalizar → **Damage Dashboard**:
  - Total errores durante la ejecución
  - Total clientes abandonados
  - Costo extra proyectado si el volumen crece al cuello de botella

#### Cascada de riesgos
Modal que muestra cómo los riesgos se propagan:
- Puntos únicos de fallo → pasos dependientes
- Cuellos de botella → impacto en el flujo
- Pasos propensos a errores → consecuencias aguas abajo

---

### Tab 3: Personas

- Heatmap interactivo Personas × Tareas
- % automatizable por persona
- Indicadores de SPOF humano (`is_only_person`)
- Costo semanal total por persona

---

### Tab 4: Fugas

- **Gráfico de área apilada** (Revenue Funnel) — fugas por categoría con importes anuales
- **Tabla de fugas**: categoría, importe mensual, importe anual, recuperable, % de recuperación
- **Tabla de solapamientos**: tipo, procesos implicados, horas/semana perdidas, costo anual

---

### Tab 5: Simulador

Ver [Módulo: Simulador](#16-módulo-simulador).

---

## 19. Fórmulas y cálculos

### Costos de proceso
```
annual_cost_hours = Σ(person.hourly_cost × person.hours_week_on_step) × 52
                    fallback: total_hours_week × 15 × 52

annual_cost_errors = error_rate_monthly × avg_error_cost × 12

total_annual_cost = annual_cost_hours + annual_cost_errors
```

### ROI de oportunidad
```
annual_hours_saving       = hours_saved_week × 52
annual_cost_saving        = annual_hours_saving × hourly_cost_profile
annual_error_saving       = errors_reduced_monthly × avg_error_cost × 12
annual_opportunity_value  = opportunities_recovered_monthly × avg_opportunity_value × 12
annual_revenue_uplift     = productive_hours_freed_week × value_per_freed_hour × 52
total_annual_savings      = annual_cost_saving + annual_error_saving
total_annual_value        = total_annual_savings + annual_opportunity_value
                            + annual_revenue_uplift + annual_leakage_recovered
payback_months            = investment ÷ (total_annual_value ÷ 12)
roi_year1_percent         = ((total_annual_value − investment) ÷ investment) × 100
```

### Heatmap — automatable %
```
automatable_percent = (Σ horas en pasos con to_be_is_automated=true
                        o to_be_is_eliminated=true)
                      ÷ total_hours_week × 100
```

### Stress model (simulador de crecimiento)
```
manual_cost(G)    = baseline × (0.65×G + 0.35×G^2.3)
automated_cost(G) = max(baseline × 0.15, baseline − annual_value) × (G^0.45)
```
Donde G = growth_percent ÷ 100.

### Conversión FTE
```
FTE = total_hours_week ÷ 40
```

### Fuga anual
```
annual_amount = monthly_amount × 12  (si no se especifica)
```

---

## 20. API — Referencia de endpoints

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/api/health` | No | Health check |
| POST | `/api/auth/login` | No | Login |
| POST | `/api/auth/register` | No | Registro |
| GET | `/api/auth/me` | Sí | Perfil usuario |
| GET | `/api/companies` | Admin | Listar empresas |
| POST | `/api/companies` | Admin | Crear empresa |
| GET | `/api/companies/{id}` | Admin | Detalle empresa |
| PUT | `/api/companies/{id}` | Admin | Editar empresa |
| GET | `/api/diagnostics` | Auth | Listar diagnósticos |
| POST | `/api/diagnostics` | Admin | Crear diagnóstico |
| GET | `/api/diagnostics/{id}` | Auth | Detalle diagnóstico |
| PUT | `/api/diagnostics/{id}` | Admin | Editar diagnóstico |
| GET | `/api/diagnostics/{id}/summary` | Auth | KPIs calculados |
| GET | `/api/diagnostics/{id}/presentation` | Auth | Pasos de presentación |
| PUT | `/api/diagnostics/{id}/presentation` | Admin | Actualizar presentación |
| GET | `/api/diagnostics/{id}/export-pdf` | Auth | Exportar PDF |
| GET | `/api/diagnostics/{id}/processes` | Auth | Listar procesos |
| POST | `/api/diagnostics/{id}/processes` | Admin | Crear proceso |
| GET | `/api/processes/{id}` | Auth | Detalle proceso |
| GET | `/api/processes/{id}/full` | Auth | Proceso con steps + flows (React Flow) |
| PUT | `/api/processes/{id}` | Admin | Editar proceso |
| GET | `/api/processes/{id}/steps` | Auth | Listar pasos |
| POST | `/api/processes/{id}/steps` | Admin | Crear paso |
| PUT | `/api/steps/{id}` | Admin | Editar paso |
| DELETE | `/api/steps/{id}` | Admin | Eliminar paso |
| PUT | `/api/processes/{id}/steps/reorder` | Admin | Reordenar pasos |
| GET | `/api/steps/{id}/persons` | Auth | Listar personas del paso |
| POST | `/api/steps/{id}/persons` | Admin | Añadir persona |
| PUT | `/api/persons/{id}` | Admin | Editar persona |
| DELETE | `/api/persons/{id}` | Admin | Eliminar persona |
| GET | `/api/diagnostics/{id}/applications` | Auth | Listar apps del diagnóstico |
| POST | `/api/diagnostics/{id}/applications` | Admin | Crear aplicación |
| PUT | `/api/applications/{id}` | Admin | Editar app |
| DELETE | `/api/applications/{id}` | Admin | Eliminar app |
| GET | `/api/steps/{id}/applications` | Auth | Apps de un paso |
| POST | `/api/steps/{id}/applications` | Admin | Vincular app a paso |
| PUT | `/api/step-applications/{id}` | Admin | Editar vínculo app-paso |
| DELETE | `/api/step-applications/{id}` | Admin | Eliminar vínculo |
| GET | `/api/processes/{id}/data-flows` | Auth | Flujos de datos |
| POST | `/api/processes/{id}/data-flows` | Admin | Crear flujo |
| PUT | `/api/data-flows/{id}` | Admin | Editar flujo |
| DELETE | `/api/data-flows/{id}` | Admin | Eliminar flujo |
| GET | `/api/diagnostics/{id}/overlaps` | Auth | Solapamientos |
| POST | `/api/diagnostics/{id}/overlaps` | Admin | Crear solapamiento |
| PUT | `/api/overlaps/{id}` | Admin | Editar solapamiento |
| DELETE | `/api/overlaps/{id}` | Admin | Eliminar solapamiento |
| GET | `/api/diagnostics/{id}/leakages` | Auth | Fugas de ingresos |
| POST | `/api/diagnostics/{id}/leakages` | Admin | Crear fuga |
| PUT | `/api/leakages/{id}` | Admin | Editar fuga |
| DELETE | `/api/leakages/{id}` | Admin | Eliminar fuga |
| GET | `/api/diagnostics/{id}/opportunities` | Auth | Oportunidades |
| POST | `/api/diagnostics/{id}/opportunities` | Admin | Crear oportunidad |
| GET | `/api/opportunities/{id}` | Auth | Detalle oportunidad |
| PUT | `/api/opportunities/{id}` | Admin | Editar oportunidad |
| GET | `/api/opportunities/{id}/roi` | Auth | ROI de oportunidad |
| PUT | `/api/opportunities/{id}/roi` | Admin | Crear/actualizar ROI |
| POST | `/api/diagnostics/{id}/simulate` | Auth | Simular oportunidades |
| GET | `/api/diagnostics/{id}/interviews` | Auth | Entrevistas |
| POST | `/api/diagnostics/{id}/interviews` | Admin | Crear entrevista |
| GET | `/api/interviews/{id}` | Auth | Detalle entrevista |
| PUT | `/api/interviews/{id}` | Admin | Editar entrevista |
| DELETE | `/api/interviews/{id}` | Admin | Eliminar entrevista |
| GET | `/api/diagnostics/{id}/heatmap` | Auth | Heatmap personas×tareas |
| GET | `/api/diagnostics/{id}/ops-canvas` | Auth | OpsCanvas |
| PUT | `/api/diagnostics/{id}/ops-canvas` | Admin | Actualizar OpsCanvas |
| POST | `/api/diagnostics/{id}/ai-import/extract` | Admin | Extraer con IA (Claude) |
| POST | `/api/diagnostics/{id}/ai-import/confirm` | Admin | Confirmar importación bulk |
