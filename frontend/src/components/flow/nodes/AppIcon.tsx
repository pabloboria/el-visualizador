/**
 * Icono de aplicación para los nodos del flujo.
 * Usa iniciales o colores como fallback si no hay icon_url.
 */

const APP_ICONS: Record<string, string> = {
  'Excel': 'XLS',
  'Presto': 'PRE',
  'ContaPlus': 'C+',
  'ContaPaqi': 'CP',
  'Odoo': 'ODO',
  'Gmail': 'GM',
  'Email (Gmail)': 'GM',
  'Email': 'EM',
  'WhatsApp': 'WA',
  'WhatsApp Business': 'WA',
  'Web (formulario)': 'WEB',
  'Web': 'WEB',
  'SAP': 'SAP',
  'Salesforce': 'SF',
  'HubSpot': 'HS',
  'Notion': 'NOT',
  'Slack': 'SLK',
  'Teams': 'TMS',
  'Zoom': 'ZM',
  'Drive': 'GD',
  'SharePoint': 'SP',
  'Papel': 'DOC',
  'Paper': 'DOC',
}

interface AppIconProps {
  name: string
  color: string | null
  size?: number
  iconUrl?: string | null
}

export function AppIcon({ name, color, size = 24, iconUrl }: AppIconProps) {
  const label = APP_ICONS[name] ?? name.slice(0, 3).toUpperCase()
  const bg = color ?? '#E2E8F0'

  return (
    <div
      className="rounded-md flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size, background: bg + '22', border: `1px solid ${bg}44` }}
      title={name}
    >
      {iconUrl ? (
        <img src={iconUrl} alt={name} style={{ width: size - 6, height: size - 6 }} className="object-contain" />
      ) : (
        <span style={{ fontSize: Math.max(size * 0.3, 7), fontWeight: 700, color: bg, lineHeight: 1 }}>
          {label}
        </span>
      )}
    </div>
  )
}
