import { useState } from 'react'
import { motion } from 'framer-motion'
import { stepsApi } from '@/api/apiClient'
import type { ProcessStepRich } from '@/types'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/ToastContext'

interface StepFormModalProps {
  processId: string
  step: ProcessStepRich | null  // null = crear nuevo
  nextOrder: number
  onSave: () => void
  onClose: () => void
}

const BLANK = {
  name: '',
  description: '',
  step_order: 1,
  is_manual: true,
  is_decision_point: false,
  is_bottleneck: false,
  is_error_prone: false,
  is_single_point_of_failure: false,
  avg_duration_minutes: '',
  wait_time_minutes: '',
  to_be_is_automated: false,
  to_be_is_eliminated: false,
  to_be_duration_minutes: '',
  to_be_description: '',
}

export function StepFormModal({ processId, step, nextOrder, onSave, onClose }: StepFormModalProps) {
  const isNew = step === null
  const [form, setForm] = useState(
    isNew
      ? { ...BLANK, step_order: nextOrder }
      : {
          name: step.name,
          description: step.description ?? '',
          step_order: step.step_order,
          is_manual: step.is_manual,
          is_decision_point: step.is_decision_point,
          is_bottleneck: step.is_bottleneck,
          is_error_prone: step.is_error_prone,
          is_single_point_of_failure: step.is_single_point_of_failure,
          avg_duration_minutes: step.avg_duration_minutes?.toString() ?? '',
          wait_time_minutes: step.wait_time_minutes?.toString() ?? '',
          to_be_is_automated: step.to_be_is_automated,
          to_be_is_eliminated: step.to_be_is_eliminated,
          to_be_duration_minutes: step.to_be_duration_minutes?.toString() ?? '',
          to_be_description: step.to_be_description ?? '',
        }
  )
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const toggle = (key: keyof typeof form) => () =>
    setForm((f) => ({ ...f, [key]: !f[key as keyof typeof f] }))

  const safeNum = (v: string) => { const n = Number(v); return v.trim() === '' || isNaN(n) ? null : n }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const payload = {
        ...form,
        avg_duration_minutes: safeNum(form.avg_duration_minutes),
        wait_time_minutes: safeNum(form.wait_time_minutes),
        to_be_duration_minutes: safeNum(form.to_be_duration_minutes),
        description: form.description || null,
        to_be_description: form.to_be_description || null,
        process_id: processId,
      }
      if (isNew) {
        await stepsApi.create(processId, payload)
      } else {
        await stepsApi.update(step!.id, payload)
      }
      onSave()
    } catch {
      toast(
        isNew ? 'Error al crear el paso. Inténtalo de nuevo.' : 'Error al guardar los cambios del paso.',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  const inputClass = 'w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]'
  const checkClass = 'flex items-center gap-2 cursor-pointer'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="font-bold text-[#1E293B]">{isNew ? 'Nuevo paso' : 'Editar paso'}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-lg">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-4 gap-3">
            <div className="col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
              <input className={inputClass} value={form.name} onChange={set('name')} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Orden</label>
              <input className={inputClass} type="number" value={form.step_order} onChange={set('step_order')} min={1} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Descripción</label>
            <textarea className={inputClass} rows={2} value={form.description} onChange={set('description')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Duración AS-IS (min)</label>
              <input className={inputClass} type="number" value={form.avg_duration_minutes} onChange={set('avg_duration_minutes')} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tiempo de espera (min)</label>
              <input className={inputClass} type="number" value={form.wait_time_minutes} onChange={set('wait_time_minutes')} />
            </div>
          </div>

          {/* Flags */}
          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">Flags del paso</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: 'is_manual',                label: 'Manual' },
                { key: 'is_decision_point',        label: 'Punto de decisión ◇' },
                { key: 'is_bottleneck',            label: 'Cuello de botella' },
                { key: 'is_error_prone',           label: 'Propenso a errores' },
                { key: 'is_single_point_of_failure', label: 'Punto único de fallo' },
              ].map(({ key, label }) => (
                <label key={key} className={checkClass}>
                  <input
                    type="checkbox"
                    checked={!!form[key as keyof typeof form]}
                    onChange={toggle(key as keyof typeof form)}
                    className="rounded"
                  />
                  <span className="text-sm text-slate-600">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* TO-BE */}
          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">Estado TO-BE</p>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <label className={checkClass}>
                <input type="checkbox" checked={form.to_be_is_automated} onChange={toggle('to_be_is_automated')} className="rounded" />
                <span className="text-sm text-slate-600">Automatizar</span>
              </label>
              <label className={checkClass}>
                <input type="checkbox" checked={form.to_be_is_eliminated} onChange={toggle('to_be_is_eliminated')} className="rounded" />
                <span className="text-sm text-slate-600">Eliminar</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Duración TO-BE (min)</label>
                <input className={inputClass} type="number" value={form.to_be_duration_minutes} onChange={set('to_be_duration_minutes')} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Descripción TO-BE</label>
                <input className={inputClass} value={form.to_be_description} onChange={set('to_be_description')} />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={loading}>{isNew ? 'Crear paso' : 'Guardar'}</Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
