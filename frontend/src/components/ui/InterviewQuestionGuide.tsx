import { useState } from 'react'
import { QUESTION_GUIDES, type InterviewType } from '@/data/interviewQuestions'

interface Props {
  interviewType?: InterviewType | null
}

export function InterviewQuestionGuide({ interviewType }: Props) {
  const [open, setOpen] = useState(false)
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set())

  const guide = interviewType ? QUESTION_GUIDES[interviewType] : null

  const typeLabel: Record<InterviewType, string> = {
    executive: 'Ejecutiva',
    operative: 'Operativa',
    validation: 'Validación',
  }

  const toggleCategory = (cat: string) => {
    setOpenCategories(prev => {
      const next = new Set(prev)
      next.has(cat) ? next.delete(cat) : next.add(cat)
      return next
    })
  }

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full px-4 py-3 flex items-center justify-between bg-slate-50 hover:bg-slate-100 transition-colors text-left"
        type="button"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-widest">
            Guía de preguntas
          </span>
          {interviewType && (
            <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded font-medium">
              {typeLabel[interviewType]}
            </span>
          )}
        </div>
        <span className="text-slate-400 text-xs ml-2">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="divide-y divide-slate-100">
          {!guide ? (
            <p className="px-4 py-3 text-xs text-slate-400 italic">
              Selecciona un tipo de entrevista para ver las preguntas sugeridas.
            </p>
          ) : (
            guide.map(({ category, questions }) => (
              <div key={category}>
                <button
                  onClick={() => toggleCategory(category)}
                  className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                  type="button"
                >
                  <span className="text-xs font-semibold text-slate-700">{category}</span>
                  <span className="text-slate-400 text-xs ml-2 flex-shrink-0">
                    {openCategories.has(category) ? '−' : `+${questions.length}`}
                  </span>
                </button>
                {openCategories.has(category) && (
                  <ul className="px-4 pb-3 space-y-2 bg-slate-50/50">
                    {questions.map((q, i) => (
                      <li key={i} className="text-xs text-slate-600 flex items-start gap-2">
                        <span className="text-blue-300 mt-0.5 flex-shrink-0">›</span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
