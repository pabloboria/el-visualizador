import { motion } from 'framer-motion'

interface Props {
  transcripts: string[]
  setTranscripts: (v: string[]) => void
  onExtract: () => void
  extracting: boolean
  error: string | null
  progressMessage?: string
}

function TranscriptSection({
  index,
  value,
  onChange,
  onRemove,
  canRemove,
  disabled,
}: {
  index: number
  value: string
  onChange: (v: string) => void
  onRemove: () => void
  canRemove: boolean
  disabled: boolean
}) {
  const isLong = value.length > 15000

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">
          Transcripción {index + 1}
        </span>
        {canRemove && !disabled && (
          <button
            onClick={onRemove}
            className="text-xs text-red-400 hover:text-red-600 transition-colors"
          >
            × Eliminar
          </button>
        )}
      </div>
      <textarea
        className="w-full h-48 px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#3B82F6] resize-none"
        placeholder={
          index === 0
            ? "Ej: 'En la reunión con María del área de ventas, describió el proceso de seguimiento de leads: primero reciben el lead por email, luego lo cargan manualmente en el CRM...'"
            : `Pega aquí la transcripción ${index + 1}...`
        }
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
      <div className="flex items-center justify-between">
        {isLong ? (
          <p className="text-xs text-blue-600 font-medium">
            ℹ Transcripción larga — se dividirá en bloques automáticamente
          </p>
        ) : (
          <span />
        )}
        <p className="text-xs text-slate-400">{value.length.toLocaleString()} car.</p>
      </div>
    </div>
  )
}

export function Step0Transcript({ transcripts, setTranscripts, onExtract, extracting, error, progressMessage }: Props) {
  const updateAt = (i: number, v: string) => {
    const next = [...transcripts]
    next[i] = v
    setTranscripts(next)
  }

  const removeAt = (i: number) => {
    setTranscripts(transcripts.filter((_, idx) => idx !== i))
  }

  const addSection = () => {
    setTranscripts([...transcripts, ''])
  }

  const MAX_TRANSCRIPTS = 6
  const hasEnoughContent = transcripts.some((t) => t.trim().length >= 100)
  const totalChars = transcripts.reduce((sum, t) => sum + t.length, 0)

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-slate-600">
        Pega la transcripción de la reunión de consultoría. Podés agregar varias transcripciones de diferentes reuniones — la IA las analizará juntas.
      </p>

      <div className="flex flex-col gap-4">
        {transcripts.map((t, i) => (
          <TranscriptSection
            key={i}
            index={i}
            value={t}
            onChange={(v) => updateAt(i, v)}
            onRemove={() => removeAt(i)}
            canRemove={transcripts.length > 1}
            disabled={extracting}
          />
        ))}
      </div>

      {!extracting && (
        <button
          onClick={addSection}
          disabled={transcripts.length >= MAX_TRANSCRIPTS}
          className="self-start text-sm text-[#3B82F6] hover:text-[#2563eb] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          + Agregar otra transcripción
        </button>
      )}

      {transcripts.length > 1 && (
        <p className="text-xs text-slate-400 -mt-2">
          Total: {totalChars.toLocaleString()} caracteres en {transcripts.length} transcripciones
          {totalChars > 25000 && ' — se procesarán en bloques automáticamente'}
        </p>
      )}

      {error && (
        <div className={`border rounded-lg px-4 py-3 text-sm ${error.toLowerCase().includes('saturad') || error.toLowerCase().includes('overload') ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {(error.toLowerCase().includes('saturad') || error.toLowerCase().includes('overload')) ? (
            <div className="flex items-start gap-2">
              <span className="text-lg leading-none mt-0.5"></span>
              <div>
                <p className="font-medium">Servidores de IA saturados</p>
                <p className="mt-0.5 text-amber-700">{error}</p>
                <p className="mt-1 text-xs text-amber-600">El sistema reintentó automáticamente 6 veces. Esperá 1-2 minutos e intentá de nuevo.</p>
              </div>
            </div>
          ) : (
            <><span className="font-medium">Error:</span> {error}</>
          )}
        </div>
      )}

      {extracting ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-3 py-8"
        >
          <div className="w-10 h-10 rounded-full border-4 border-[#3B82F6] border-t-transparent animate-spin" />
          <p className="text-sm text-slate-600 font-medium">{progressMessage ?? 'Analizando transcripción con IA...'}</p>
          <p className="text-xs text-slate-400">
            {totalChars > 44000
              ? 'Transcripción muy larga — esto puede tardar 2–4 minutos'
              : totalChars > 22000
              ? 'Procesando en bloques — esto puede tardar 1–2 minutos'
              : 'Esto puede tardar 20–40 segundos'}
          </p>
        </motion.div>
      ) : (
        <button
          onClick={onExtract}
          disabled={!hasEnoughContent}
          className="self-end px-5 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#2a4f7c] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Extraer con IA
        </button>
      )}
    </div>
  )
}
