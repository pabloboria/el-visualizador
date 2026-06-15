"""
Generador de PDF — Informe de Diagnóstico Operacional
Apralize Innovations

Decisiones de arquitectura:
- Sin @page :first   → evita que WeasyPrint no pueda resolver anchos en %
                        en el contexto de la primera página con margin:0.
- Márgenes normales  → la portada tiene bordes blancos (18/20 mm), pero el
                        layout es 100 % confiable porque el ancho del bloque
                        contenedor siempre es 210-40 = 170 mm.
- CSS explícito      → table/tr/td/th con display declarado para que WeasyPrint
                        no dependa de su hoja de estilos interna (UA stylesheet).
- white-space:nowrap → valores monetarios (931K€) nunca se parten en líneas.
- Sin floats, sin flexbox, sin display:table-cell en <div>.
  Solo <table><tr><td> con CSS explícito — el layout más probado de HTML.
"""
from datetime import date
from typing import Any


# ─────────────────────────────────────────────────────────────────────────────
# Helpers de formato
# ─────────────────────────────────────────────────────────────────────────────

def _eur(value) -> str:
    try:
        n = float(value or 0)
        if n >= 1_000_000:
            return f"{n / 1_000_000:.1f}M\u20ac"
        if n >= 1_000:
            return f"{n / 1_000:.0f}K\u20ac"
        return f"{n:.0f}\u20ac"
    except (TypeError, ValueError):
        return "-"


def _pct(value) -> str:
    try:
        return f"{float(value or 0):.0f}%"
    except (TypeError, ValueError):
        return "-"


def _months(value) -> str:
    try:
        m = float(value or 0)
        if m <= 0:
            return "-"
        if m < 1:
            return f"{m * 30:.0f} dias"
        return f"{m:.1f} meses"
    except (TypeError, ValueError):
        return "-"


def _payback_color(months) -> str:
    try:
        m = float(months or 999)
        if m <= 6:
            return "#10B981"
        if m <= 12:
            return "#F59E0B"
        return "#EF4444"
    except (TypeError, ValueError):
        return "#94A3B8"


def _h(text) -> str:
    """Escapa caracteres HTML especiales."""
    return (str(text or "")
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;"))


# ─────────────────────────────────────────────────────────────────────────────
# Función principal
# ─────────────────────────────────────────────────────────────────────────────

def generate_report_html(
    diag: Any,
    summary: Any,
    processes: list,
    leakages: list,
    opportunities: list,
    opp_rois: dict,
) -> str:

    today         = date.today().strftime("%d/%m/%Y")
    total_cost    = _eur(summary.total_inefficiency_cost)
    total_savings = _eur(summary.total_savings_potential)
    total_leakage = _eur(summary.total_revenue_leakage)
    hours_week    = f"{float(summary.hours_week_manual or 0):.0f} h/sem"
    company_name  = _h(summary.company_name or "")
    exec_summary  = _h(diag.executive_summary or "")
    diag_name     = _h(diag.name or "")
    proc_count    = int(summary.processes_count or 0)

    # ── Procesos ──────────────────────────────────────────────────────────
    process_rows = ""
    for p in processes:
        engine = {
            "captacion": "Captacion",
            "entrega":   "Entrega",
            "soporte":   "Soporte",
        }.get(p.engine or "", "-")
        hrs  = f"{float(p.total_hours_week or 0):.0f} h/sem" if p.total_hours_week else "-"
        star = "&#9733; " if p.is_priority else ""
        process_rows += (
            f'<tr>'
            f'<td class="pl">{star}{_h(p.name)}</td>'
            f'<td>{engine}</td>'
            f'<td class="r nw">{hrs}</td>'
            f'<td class="r nw red">{_eur(p.total_annual_cost)}</td>'
            f'</tr>'
        )

    # ── Fugas ─────────────────────────────────────────────────────────────
    leakage_rows      = ""
    total_leakage_val = sum(float(l.annual_amount or 0) for l in leakages)
    CAT = {
        "unbilled_hours":        "Horas no facturadas",
        "lost_leads":            "Leads perdidos",
        "lost_renewals":         "Renovaciones perdidas",
        "uncollected":           "Impagos",
        "unbilled_services":     "Servicios no facturados",
        "uncontrolled_discounts":"Descuentos no controlados",
    }
    for lk in sorted(leakages, key=lambda x: float(x.annual_amount or 0), reverse=True):
        cat  = CAT.get(lk.category or "", _h(lk.category or "-"))
        rec  = "Si" if lk.is_recoverable else "No"
        recp = f"{lk.recovery_percentage}%" if lk.recovery_percentage else "-"
        leakage_rows += (
            f'<tr>'
            f'<td class="pl">{_h(lk.name)}</td>'
            f'<td>{cat}</td>'
            f'<td class="r nw red">{_eur(lk.annual_amount)}</td>'
            f'<td class="c">{rec}</td>'
            f'<td class="c">{recp}</td>'
            f'</tr>'
        )

    # ── Oportunidades (Blueprint narrativo) ───────────────────────────────
    _QUADRANT_MAP = {
        ('high', 'low'):  'Quick Win — alto impacto, bajo esfuerzo',
        ('high', 'high'): 'Estratégico — alto impacto, alto esfuerzo',
        ('low',  'low'):  'Deseable — bajo impacto, bajo esfuerzo',
        ('low',  'high'): 'Evitar — bajo impacto, alto esfuerzo',
    }
    _TYPE_LABEL = {
        'quick_win':    'Quick Win',
        'strategic':    'Estratégico',
        'nice_to_have': 'Deseable',
    }

    opp_cards_html = ""
    total_inv = 0.0
    total_val = 0.0
    for opp in opportunities:
        roi     = opp_rois.get(str(opp.id))
        inv     = float(roi.investment_amount or 0) if roi else 0.0
        val     = float(roi.total_annual_value or 0) if roi else 0.0
        payback = float(roi.payback_months or 0) if roi else 0.0
        roi_p   = float(roi.roi_year1_percent or 0) if roi else 0.0
        total_inv += inv
        total_val += val
        pb_col  = _payback_color(payback)
        tlabel  = _TYPE_LABEL.get(opp.opportunity_type or '', _h(opp.opportunity_type or ''))

        # Cuadrante basado en scores
        quadrant_html = ""
        if opp.impact_score is not None and opp.effort_score is not None:
            ik = 'high' if opp.impact_score >= 5 else 'low'
            ek = 'high' if opp.effort_score >= 5 else 'low'
            quadrant_text = _QUADRANT_MAP.get((ik, ek), '')
            if quadrant_text:
                quadrant_html = f'<div class="opp-lbl" style="margin-top:3mm">Cuadrante</div><div class="opp-val">{quadrant_text}</div>'

        # Citas de evidencia
        quotes_html = ""
        raw_quotes = getattr(opp, 'evidence_quotes', None)
        if raw_quotes:
            quotes_html = '<div class="opp-lbl" style="margin-top:3mm">Evidencia del equipo</div>'
            for q in raw_quotes[:3]:
                quotes_html += f'<div class="opp-quote">&ldquo;{_h(str(q))}&rdquo;</div>'

        inv_str     = _eur(inv)     if inv     > 0 else '—'
        val_str     = _eur(val)     if val     > 0 else '—'
        payback_str = _months(payback) if payback > 0 else '—'
        roi_str     = _pct(roi_p)   if roi_p  != 0 else '—'

        opp_cards_html += f"""
<table class="opp-card">
  <tr><td class="opp-card-header">
    <div class="opp-card-name">{_h(opp.name)}</div>
    <div class="opp-card-badge">{tlabel}</div>
  </td></tr>
  <tr><td class="opp-card-body">
    <div class="opp-lbl">Problema detectado</div>
    <div class="opp-val">{_h(opp.description or 'Sin descripción')}</div>
    {quotes_html}
    {quadrant_html}
    <table class="opp-metrics">
      <tr>
        <td><div class="opp-metrics-lbl">Inversión</div><div class="opp-metrics-val">{inv_str}</div></td>
        <td><div class="opp-metrics-lbl">Valor anual</div><div class="opp-metrics-val green">{val_str}</div></td>
        <td><div class="opp-metrics-lbl">Payback</div><div class="opp-metrics-val" style="color:{pb_col}">{payback_str}</div></td>
        <td><div class="opp-metrics-lbl">ROI Año 1</div><div class="opp-metrics-val">{roi_str}</div></td>
      </tr>
    </table>
  </td></tr>
</table>"""

    # ── Próximos pasos ─────────────────────────────────────────────────────
    quick_wins = [o.name for o in opportunities if (o.opportunity_type or "") == "quick_win"][:2]
    strategics = [o.name for o in opportunities if (o.opportunity_type or "") == "strategic"][:1]
    step1 = (
        (f"Implementar quick wins: {', '.join(_h(n) for n in quick_wins)}. " if quick_wins
         else "Identificar y priorizar acciones inmediatas. ")
        + "Reunion de kick-off con responsables para confirmar alcance."
    )
    step2 = (
        (f"Iniciar proyecto estrategico: {_h(strategics[0])}. " if strategics
         else "Disenar el plan de transformacion operacional. ")
        + "Hoja de ruta con hitos, responsables y metricas quincenales."
    )
    step3 = (
        f"Ejecucion del plan con revisiones quincenales. "
        f"Dashboard de ROI real vs. proyectado de {_eur(total_val)}/año."
    )

    def step_block(num, title, body):
        return (
            f'<table class="step-table">'
            f'<tr>'
            f'<td class="step-num">{num}</td>'
            f'<td class="step-body">'
            f'<div class="step-title">{title}</div>'
            f'<div class="step-desc">{body}</div>'
            f'</td>'
            f'</tr>'
            f'</table>'
        )

    next_steps_html = f"""
  <div class="section pb">
    <div class="sh">05 &middot; Proximos Pasos Recomendados</div>
    {step_block("01", "Validacion y priorizacion &mdash; Semanas 1-2", step1)}
    {step_block("02", "Diseno del plan de accion &mdash; Semanas 3-6",  step2)}
    {step_block("03", "Implementacion y seguimiento &mdash; Meses 2-6", step3)}
  </div>
""" if opportunities else ""

    leakages_section = f"""
  <div class="section pb">
    <div class="sh">03 &middot; Fugas de Ingreso &mdash; {_eur(total_leakage_val)}/año</div>
    <table class="data-table">
      <colgroup>
        <col style="width:30%"><col style="width:28%">
        <col style="width:18%"><col style="width:12%"><col style="width:12%">
      </colgroup>
      <thead><tr>
        <th class="pl">Concepto</th><th>Categoria</th>
        <th class="r">Fuga anual</th>
        <th class="c">Recuperable</th>
        <th class="c">% Rec.</th>
      </tr></thead>
      <tbody>{leakage_rows}</tbody>
    </table>
  </div>
""" if leakages else ""

    opps_section = f"""
  <div class="section">
    <div class="sh">04 &middot; Oportunidades de Mejora &mdash; Money Slide</div>
    <table class="opp-summary-bar">
      <tr>
        <td style="color:#64748B">Inversión total: <strong>{_eur(total_inv)}</strong></td>
        <td style="color:#10B981;text-align:right">Valor total anual: <strong>{_eur(total_val)}</strong></td>
      </tr>
    </table>
    {opp_cards_html}
  </div>
""" if opportunities else ""

    # ── HTML completo ──────────────────────────────────────────────────────
    html = f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Informe Diagnostico</title>
  <style>

    /* ── Página ──────────────────────────────────────────────────────── */
    @page {{
      margin: 18mm 20mm;
      size: A4;
      @bottom-center {{
        content: "Apralize Innovations  ·  Confidencial  ·  "
                 counter(page) " / " counter(pages);
        font-size: 8pt;
        color: #94A3B8;
        font-family: Arial, Helvetica, sans-serif;
      }}
    }}

    /* ── Reset mínimo ─────────────────────────────────────────────────── */
    * {{ box-sizing: border-box; margin: 0; padding: 0; word-wrap: break-word; }}

    body {{
      font-family: Arial, Helvetica, sans-serif;
      color: #1E293B;
      font-size: 10pt;
      line-height: 1.5;
    }}

    /* ── CRÍTICO: display explícito para todos los elementos de tabla ──
       Evita cualquier conflicto con la UA stylesheet de WeasyPrint.
       ────────────────────────────────────────────────────────────────── */
    table  {{ display: table !important; }}
    thead  {{ display: table-header-group !important; }}
    tbody  {{ display: table-row-group !important; }}
    tr     {{ display: table-row !important; }}
    th, td {{ display: table-cell !important; vertical-align: middle; }}

    /* ── Utilidades generales ─────────────────────────────────────────── */
    .r    {{ text-align: right; }}
    .c    {{ text-align: center; }}
    .pl   {{ padding-left: 4mm; }}
    .nw   {{ white-space: nowrap; }}        /* evita cortar "931K€" */
    .pb   {{ page-break-before: always; }}
    .red  {{ color: #EF4444; font-weight: 600; }}
    .green{{ color: #10B981; font-weight: 600; }}
    .muted{{ color: #94A3B8; font-size: 8pt; }}

    .section {{ margin-bottom: 10mm; page-break-inside: avoid; }}
    .sh {{
      font-size: 13pt; font-weight: 700; color: #1E3A5F;
      border-bottom: 2px solid #1E3A5F;
      padding-bottom: 2mm; margin-bottom: 5mm;
    }}

    /* ── Portada ─────────────────────────────────────────────────────── */
    .cover {{
      background: #1E3A5F;
      color: white;
      page-break-after: always;
      padding: 50mm 0 20mm 0;
      text-align: center;
    }}
    .cover-logo   {{ font-size: 28pt; font-weight: 900; letter-spacing: -1px; margin-bottom: 14mm; }}
    .cover-co     {{ font-size: 22pt; font-weight: 700; line-height: 1.25; margin-bottom: 5mm; }}
    .cover-diag   {{ font-size: 13pt; color: #C0CDD8; margin-bottom: 4mm; }}
    .cover-tag    {{ font-size: 10pt; font-style: italic; color: #8FA4B4; margin-bottom: 16mm; }}
    .cover-date   {{ font-size: 8.5pt; color: #7A96AC; margin-top: 14mm; }}

    /* ── KPI strip portada ───────────────────────────────────────────── */
    .kpi-strip {{
      border: 1px solid #3D6080;
      background: #243F62;
      margin: 0 auto;
      width: 90%;           /* 90% del área de contenido (170mm) ≈ 153mm */
      border-collapse: collapse;
    }}
    .kpi-strip td {{
      width: 33.33%;
      text-align: center;
      padding: 8mm 5mm;
      border-right: 1px solid #3D6080;
    }}
    .kpi-strip td:last-child {{ border-right: none; }}
    .kpi-val {{
      font-size: 24pt; font-weight: 900; color: white;
      white-space: nowrap; line-height: 1; margin-bottom: 2.5mm;
    }}
    .kpi-lbl {{
      font-size: 7pt; color: #94B0C4; text-transform: uppercase;
      letter-spacing: 0.4px; line-height: 1.4;
    }}

    /* ── KPI cards resumen ───────────────────────────────────────────── */
    .kpi-cards {{
      border-collapse: separate;
      border-spacing: 2mm 0;
      margin-bottom: 7mm;
      width: 100%;
    }}
    .kpi-card {{
      width: 25%;
      text-align: center;
      padding: 4mm 3mm;
      border: 1.5px solid #E2E8F0;
      background: white;
    }}
    .kpi-card-lbl {{
      font-size: 7pt; text-transform: uppercase; color: #64748B;
      letter-spacing: 0.4px; margin-bottom: 1.5mm;
    }}
    .kpi-card-val {{
      font-size: 17pt; font-weight: 900; color: #1E3A5F;
      white-space: nowrap; line-height: 1;
    }}

    /* ── Tablas de datos ─────────────────────────────────────────────── */
    .data-table {{
      width: 100%; border-collapse: collapse;
      font-size: 9pt; margin-bottom: 5mm;
    }}
    .data-table th {{
      background: #1E3A5F; color: white; font-weight: 700;
      padding: 3.5mm 4mm; text-align: left;
      text-transform: uppercase; font-size: 7.5pt; letter-spacing: 0.2px;
    }}
    .data-table td {{
      padding: 3mm 4mm; border-bottom: 1px solid #E2E8F0;
    }}
    .data-table tr:nth-child(even) td {{ background: #F8FAFC; }}
    .total-row td {{ background: #1E3A5F !important; color: white; font-size: 10pt; }}

    /* ── Próximos pasos ──────────────────────────────────────────────── */
    .step-table {{
      width: 100%; border-collapse: collapse;
      border: 1.5px solid #E2E8F0; background: #FAFBFC;
      margin-bottom: 3mm;
    }}
    .step-num {{
      width: 14mm; font-size: 22pt; font-weight: 900; color: #CBD5E1;
      line-height: 1; padding: 4mm 4mm 4mm 5mm;
      vertical-align: top;
    }}
    .step-body {{
      padding: 4mm 5mm; vertical-align: top;
    }}
    .step-title {{
      font-size: 10pt; font-weight: 700; color: #1E3A5F; margin-bottom: 1.5mm;
    }}
    .step-desc  {{ font-size: 9pt; color: #475569; line-height: 1.5; }}

    /* ── Cierre ──────────────────────────────────────────────────────── */
    .close-page {{
      page-break-before: always;
      background: #1E3A5F;
      padding: 25mm 20mm;
      color: white;
      text-align: center;
    }}
    .close-box {{
      background: #243F62; border: 1px solid #3D6080;
      padding: 5mm 12mm; display: inline-block;
      margin-top: 10mm;
    }}

    /* ── Tarjetas de oportunidades (Blueprint) ─────────────────── */
    .opp-card {{ border: 1.5px solid #E2E8F0; margin-bottom: 4mm; page-break-inside: avoid; width: 100%; border-collapse: collapse; }}
    .opp-card-header {{ background: #1E3A5F; color: white; padding: 3mm 5mm; }}
    .opp-card-name {{ font-size: 10.5pt; font-weight: 700; word-wrap: break-word; }}
    .opp-card-badge {{ font-size: 7.5pt; color: #A0B4C8; text-transform: uppercase; letter-spacing: 0.3px; margin-top: 0.5mm; }}
    .opp-card-body {{ padding: 4mm 5mm; }}
    .opp-lbl {{ font-size: 7pt; text-transform: uppercase; letter-spacing: 0.4px; color: #64748B; font-weight: 700; margin-bottom: 1mm; }}
    .opp-val {{ font-size: 9pt; color: #334155; line-height: 1.5; }}
    .opp-quote {{ font-style: italic; color: #475569; font-size: 8.5pt; border-left: 3px solid #93C5FD; padding-left: 3mm; margin-top: 1mm; line-height: 1.5; }}
    .opp-metrics {{ border-collapse: collapse; width: 100%; margin-top: 3mm; }}
    .opp-metrics td {{ padding: 2mm 3mm; border: 1px solid #E2E8F0; font-size: 8pt; text-align: center; width: 25%; }}
    .opp-metrics-lbl {{ font-size: 7pt; color: #94A3B8; text-transform: uppercase; }}
    .opp-metrics-val {{ font-weight: 700; font-size: 10pt; }}
    .opp-summary-bar {{ width: 100%; border-collapse: collapse; margin-bottom: 3mm; }}
    .opp-summary-bar td {{ font-size: 8pt; padding: 1.5mm 0; }}

  </style>
</head>
<body>

<!-- ═══════════════════════════════════════════════════════
     PORTADA
     Sin @page :first → márgenes normales (18mm / 20mm).
     La portada tiene bordes blancos pero el layout es confiable:
     el ancho del contenedor siempre = 210 - 40 = 170mm.
     El KPI strip usa width:90% del contenedor y td:width:33.33%.
     ═══════════════════════════════════════════════════════ -->
<div class="cover">

  <div class="cover-logo">
    Apra<span style="color:#60A5FA">lize</span>
  </div>

  <div class="cover-co">{company_name}</div>
  <div class="cover-diag">{diag_name}</div>
  <div class="cover-tag">
    Diagnostico Operacional &middot; Informe Confidencial
  </div>

  <table class="kpi-strip">
    <tr>
      <td>
        <div class="kpi-val">{total_cost}</div>
        <div class="kpi-lbl">Coste de Ineficiencias / año</div>
      </td>
      <td>
        <div class="kpi-val" style="color:#6EE7B7">{total_savings}</div>
        <div class="kpi-lbl">Ahorro Potencial</div>
      </td>
      <td>
        <div class="kpi-val">{proc_count}</div>
        <div class="kpi-lbl">Procesos Analizados</div>
      </td>
    </tr>
  </table>

  <div class="cover-date">
    Preparado exclusivamente para {company_name}
    &nbsp;&middot;&nbsp; {today}
  </div>

</div>


<!-- ═══════════════════════════════════════════════════════
     01 · RESUMEN EJECUTIVO
     ═══════════════════════════════════════════════════════ -->
<div class="section">
  <div class="sh">01 &middot; Resumen Ejecutivo</div>

  <table class="kpi-cards">
    <tr>
      <td class="kpi-card">
        <div class="kpi-card-lbl">Coste Ineficiencias / año</div>
        <div class="kpi-card-val" style="color:#EF4444">{total_cost}</div>
      </td>
      <td class="kpi-card">
        <div class="kpi-card-lbl">Ahorro Potencial</div>
        <div class="kpi-card-val" style="color:#10B981">{total_savings}</div>
      </td>
      <td class="kpi-card">
        <div class="kpi-card-lbl">Fuga de Ingresos</div>
        <div class="kpi-card-val" style="color:#F59E0B">{total_leakage}</div>
      </td>
      <td class="kpi-card">
        <div class="kpi-card-lbl">Horas Manuales / sem</div>
        <div class="kpi-card-val">{hours_week}</div>
      </td>
    </tr>
  </table>

  {f'<div style="background:#F0F7FF;border-left:4px solid #3B82F6;padding:4mm 5mm;font-size:10pt;color:#334155;margin-bottom:8mm;line-height:1.6">{exec_summary}</div>' if exec_summary else ''}
</div>


<!-- ═══════════════════════════════════════════════════════
     02 · ANÁLISIS DE PROCESOS
     ═══════════════════════════════════════════════════════ -->
<div class="section">
  <div class="sh">02 &middot; Analisis de Procesos ({proc_count})</div>
  <table class="data-table">
    <colgroup>
      <col style="width:42%"><col style="width:18%">
      <col style="width:20%"><col style="width:20%">
    </colgroup>
    <thead>
      <tr>
        <th class="pl">Proceso</th>
        <th>Motor</th>
        <th class="r">Horas / sem</th>
        <th class="r">Coste anual</th>
      </tr>
    </thead>
    <tbody>{process_rows}</tbody>
  </table>
</div>


<!-- 03 · FUGAS -->
{leakages_section}

<!-- 04 · MONEY SLIDE -->
{opps_section}

<!-- 05 · PRÓXIMOS PASOS -->
{next_steps_html}


<!-- ═══════════════════════════════════════════════════════
     CIERRE
     ═══════════════════════════════════════════════════════ -->
<div class="close-page">
  <div style="font-size:20pt;font-weight:700;margin-bottom:5mm;color:white">
    Listo para recuperar
    <span class="nw">{total_savings}</span> este año?
  </div>
  <div style="font-size:11pt;color:#C8D4DF;margin-bottom:3mm">
    Este informe ha sido preparado exclusivamente para
    <strong>{company_name}</strong>.
  </div>
  <div style="font-size:10pt;color:#C8D4DF">
    Los datos son confidenciales y no deben distribuirse sin autorizacion.
  </div>
  <div class="close-box">
    <div style="font-size:12pt;font-weight:700;color:white;margin-bottom:1.5mm">
      david@apralize.com
    </div>
    <div style="font-size:9pt;color:#94B0C4">
      apralize.com &nbsp;&middot;&nbsp; Apralize Innovations
    </div>
  </div>
</div>

</body>
</html>
"""
    return html
