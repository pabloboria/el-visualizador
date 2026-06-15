import { create } from 'zustand'
import type { Diagnostic, DiagnosticSummary } from '@/types'

interface DiagnosticState {
  currentDiagnostic: Diagnostic | null
  summary: DiagnosticSummary | null
  setDiagnostic: (d: Diagnostic) => void
  setSummary: (s: DiagnosticSummary) => void
  clear: () => void
}

export const useDiagnosticStore = create<DiagnosticState>((set) => ({
  currentDiagnostic: null,
  summary: null,
  setDiagnostic: (d) => set({ currentDiagnostic: d }),
  setSummary: (s) => set({ summary: s }),
  clear: () => set({ currentDiagnostic: null, summary: null }),
}))
