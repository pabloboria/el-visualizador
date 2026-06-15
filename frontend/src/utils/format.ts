/** Formatea número como moneda € con separadores europeos */
export function formatCurrency(value: number | null | undefined, decimals = 0): string {
  if (value == null || isNaN(value) || !isFinite(value)) return '—'
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Formatea número con separadores (para KPIs sin símbolo de moneda) */
export function formatNumber(value: number | null | undefined, decimals = 1): string {
  if (value == null || isNaN(value) || !isFinite(value)) return '—'
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Convierte horas semanales a FTE (1 FTE = 40h/semana) */
export function hoursToFTE(hoursWeek: number | null | undefined): string {
  if (hoursWeek == null) return '—'
  return formatNumber(hoursWeek / 40, 1)
}

/** Formatea meses a texto legible */
export function formatPayback(months: number | null | undefined): string {
  if (months == null || isNaN(months) || !isFinite(months)) return '—'
  if (months < 1) return '<1 mes'
  if (months < 12) return `${Math.round(months)} meses`
  return `${(months / 12).toFixed(1)} años`
}

/** Formatea porcentaje */
export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value == null || isNaN(value) || !isFinite(value)) return '—'
  return `${formatNumber(value, decimals)}%`
}

/** Formatea horas */
export function formatHours(hours: number | null | undefined): string {
  if (hours == null || isNaN(hours) || !isFinite(hours)) return '—'
  if (hours < 1) return `${Math.round(hours * 60)} min`
  return `${formatNumber(hours, 1)} h`
}
