const STEPS = ['Transcripción', 'Procesos', 'Pasos', 'Oportunidades', 'Confirmar']

export function WizardStepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0">
      {STEPS.map((label, i) => {
        const isDone = i < current
        const isActive = i === current
        return (
          <div key={i} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                  isDone
                    ? 'bg-[#3B82F6] text-white'
                    : isActive
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                {isDone ? '✓' : i + 1}
              </div>
              <span
                className={`text-xs mt-1 whitespace-nowrap ${
                  isActive ? 'text-[#1E3A5F] font-medium' : 'text-slate-400'
                }`}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`w-12 h-0.5 mx-1 mb-4 ${isDone ? 'bg-[#3B82F6]' : 'bg-slate-200'}`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
