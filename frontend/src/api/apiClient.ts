import axios from 'axios'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Inyectar token en cada request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Redirigir a login si 401
apiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default apiClient

// ── Endpoints ──────────────────────────────────────────────────────────────────

import type {
  AuthToken, User, Company, Diagnostic, DiagnosticSummary,
  Process, ProcessFull, ProcessFlowData, ProcessStep, Application, StepApplication,
  StepPerson, DataFlow, ProcessOverlap, RevenueLeakage, Opportunity,
  ROICalculation, HeatmapData, SimulationResult, Interview,
  AIExtractionResult, AIImportConfirmResult, DiagnosticInsights,
} from '@/types'

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<AuthToken>('/auth/login', { email, password }),
  register: (data: { email: string; password: string; full_name?: string; role?: string; company_id?: string }) =>
    apiClient.post<AuthToken>('/auth/register', data),
  me: () => apiClient.get<User>('/auth/me'),
}

// Users (admin management)
export const usersApi = {
  listByCompany: (companyId: string) =>
    apiClient.get<User[]>(`/companies/${companyId}/users`),
  delete: (userId: string) =>
    apiClient.delete(`/users/${userId}`),
  resetPassword: (userId: string, password: string) =>
    apiClient.put(`/users/${userId}/password`, { password }),
}

// Companies
export const companiesApi = {
  list: () => apiClient.get<Company[]>('/companies'),
  get: (id: string) => apiClient.get<Company>(`/companies/${id}`),
  create: (data: Partial<Company>) => apiClient.post<Company>('/companies', data),
  update: (id: string, data: Partial<Company>) => apiClient.put<Company>(`/companies/${id}`, data),
  delete: (id: string) => apiClient.delete(`/companies/${id}`),
}

// Diagnostics
export const diagnosticsApi = {
  list: () => apiClient.get<Diagnostic[]>('/diagnostics'),
  get: (id: string) => apiClient.get<Diagnostic>(`/diagnostics/${id}`),
  create: (data: Partial<Diagnostic> & { company_id: string }) => apiClient.post<Diagnostic>('/diagnostics', data),
  update: (id: string, data: Partial<Diagnostic>) => apiClient.put<Diagnostic>(`/diagnostics/${id}`, data),
  summary: (id: string) => apiClient.get<DiagnosticSummary>(`/diagnostics/${id}/summary`),
  getPresentation: (id: string) => apiClient.get<{ presentation_steps: unknown[] }>(`/diagnostics/${id}/presentation`),
  updatePresentation: (id: string, steps: unknown[]) =>
    apiClient.put(`/diagnostics/${id}/presentation`, { presentation_steps: steps }),
  exportPdf: (id: string) =>
    apiClient.get(`/diagnostics/${id}/export-pdf`, { responseType: 'blob' }),
}

// Processes
export const processesApi = {
  list: (diagnosticId: string) => apiClient.get<Process[]>(`/diagnostics/${diagnosticId}/processes`),
  get: (id: string) => apiClient.get<Process>(`/processes/${id}`),
  getFull: (id: string) => apiClient.get<ProcessFlowData>(`/processes/${id}/full`),
  create: (diagnosticId: string, data: Partial<Process>) =>
    apiClient.post<Process>(`/diagnostics/${diagnosticId}/processes`, data),
  update: (id: string, data: Partial<Process>) => apiClient.put<Process>(`/processes/${id}`, data),
  delete: (id: string) => apiClient.delete(`/processes/${id}`),
}

// Steps
export const stepsApi = {
  list: (processId: string) => apiClient.get<ProcessStep[]>(`/processes/${processId}/steps`),
  create: (processId: string, data: Partial<ProcessStep>) =>
    apiClient.post<ProcessStep>(`/processes/${processId}/steps`, data),
  update: (id: string, data: Partial<ProcessStep>) => apiClient.put<ProcessStep>(`/steps/${id}`, data),
  delete: (id: string) => apiClient.delete(`/steps/${id}`),
  reorder: (processId: string, ids: string[]) =>
    apiClient.put(`/processes/${processId}/steps/reorder`, ids),
}

// Applications
export const applicationsApi = {
  list: (diagnosticId: string) => apiClient.get<Application[]>(`/diagnostics/${diagnosticId}/applications`),
  create: (diagnosticId: string, data: Partial<Application>) =>
    apiClient.post<Application>(`/diagnostics/${diagnosticId}/applications`, data),
  update: (id: string, data: Partial<Application>) => apiClient.put<Application>(`/applications/${id}`, data),
  delete: (id: string) => apiClient.delete(`/applications/${id}`),
}

// Step Applications
export const stepApplicationsApi = {
  list: (stepId: string) => apiClient.get<StepApplication[]>(`/steps/${stepId}/applications`),
  create: (stepId: string, data: Partial<StepApplication>) =>
    apiClient.post<StepApplication>(`/steps/${stepId}/applications`, data),
  delete: (id: string) => apiClient.delete(`/step-applications/${id}`),
}

// Step Persons
export const stepPersonsApi = {
  list: (stepId: string) => apiClient.get<StepPerson[]>(`/steps/${stepId}/persons`),
  create: (stepId: string, data: Partial<StepPerson>) =>
    apiClient.post<StepPerson>(`/steps/${stepId}/persons`, data),
  update: (id: string, data: Partial<StepPerson>) => apiClient.put<StepPerson>(`/persons/${id}`, data),
  delete: (id: string) => apiClient.delete(`/persons/${id}`),
}

// Data Flows
export const dataFlowsApi = {
  list: (processId: string) => apiClient.get<DataFlow[]>(`/processes/${processId}/data-flows`),
  create: (processId: string, data: Partial<DataFlow>) =>
    apiClient.post<DataFlow>(`/processes/${processId}/data-flows`, data),
  update: (id: string, data: Partial<DataFlow>) => apiClient.put<DataFlow>(`/data-flows/${id}`, data),
  delete: (id: string) => apiClient.delete(`/data-flows/${id}`),
}

// Overlaps
export const overlapsApi = {
  list: (diagnosticId: string) => apiClient.get<ProcessOverlap[]>(`/diagnostics/${diagnosticId}/overlaps`),
  create: (diagnosticId: string, data: Partial<ProcessOverlap>) =>
    apiClient.post<ProcessOverlap>(`/diagnostics/${diagnosticId}/overlaps`, data),
  update: (id: string, data: Partial<ProcessOverlap>) =>
    apiClient.put<ProcessOverlap>(`/overlaps/${id}`, data),
  delete: (id: string) => apiClient.delete(`/overlaps/${id}`),
}

// Leakages
export const leakagesApi = {
  list: (diagnosticId: string) => apiClient.get<RevenueLeakage[]>(`/diagnostics/${diagnosticId}/leakages`),
  create: (diagnosticId: string, data: Partial<RevenueLeakage>) =>
    apiClient.post<RevenueLeakage>(`/diagnostics/${diagnosticId}/leakages`, data),
  update: (id: string, data: Partial<RevenueLeakage>) =>
    apiClient.put<RevenueLeakage>(`/leakages/${id}`, data),
  delete: (id: string) => apiClient.delete(`/leakages/${id}`),
}

// Opportunities
export const opportunitiesApi = {
  list: (diagnosticId: string) => apiClient.get<Opportunity[]>(`/diagnostics/${diagnosticId}/opportunities`),
  get: (id: string) => apiClient.get<Opportunity>(`/opportunities/${id}`),
  create: (diagnosticId: string, data: Partial<Opportunity>) =>
    apiClient.post<Opportunity>(`/diagnostics/${diagnosticId}/opportunities`, data),
  update: (id: string, data: Partial<Opportunity>) =>
    apiClient.put<Opportunity>(`/opportunities/${id}`, data),
  getRoi: (id: string) => apiClient.get<ROICalculation>(`/opportunities/${id}/roi`),
  upsertRoi: (id: string, data: Partial<ROICalculation>) =>
    apiClient.put<ROICalculation>(`/opportunities/${id}/roi`, data),
  simulate: (diagnosticId: string, activeIds: string[], growthPercent = 0) =>
    apiClient.post<SimulationResult>(`/diagnostics/${diagnosticId}/simulate`, {
      active_opportunities: activeIds,
      growth_percent: growthPercent,
    }),
}

// Heatmap
export const heatmapApi = {
  get: (diagnosticId: string) => apiClient.get<HeatmapData>(`/diagnostics/${diagnosticId}/heatmap`),
}

// Interviews
export const interviewsApi = {
  list: (diagnosticId: string) => apiClient.get<Interview[]>(`/diagnostics/${diagnosticId}/interviews`),
  get: (id: string) => apiClient.get<Interview>(`/interviews/${id}`),
  create: (diagnosticId: string, data: Partial<Interview>) =>
    apiClient.post<Interview>(`/diagnostics/${diagnosticId}/interviews`, data),
  update: (id: string, data: Partial<Interview>) => apiClient.put<Interview>(`/interviews/${id}`, data),
  delete: (id: string) => apiClient.delete(`/interviews/${id}`),
}

// Insights
export const insightsApi = {
  get: (diagnosticId: string) =>
    apiClient.get<DiagnosticInsights>(`/diagnostics/${diagnosticId}/insights`),
  refresh: (diagnosticId: string) =>
    apiClient.post<DiagnosticInsights>(`/diagnostics/${diagnosticId}/insights/refresh`),
}

// AI Import
export const aiImportApi = {
  extract: (diagnosticId: string, transcripts: string[]) =>
    apiClient.post<AIExtractionResult>(
      `/diagnostics/${diagnosticId}/ai-import/extract`,
      { transcripts },
      { timeout: 180000 },
    ),
  extractAsync: (diagnosticId: string, transcripts: string[]) =>
    apiClient.post<{ job_id: string; status: string }>(
      `/diagnostics/${diagnosticId}/ai-import/extract-async`,
      { transcripts },
    ),
  pollJob: (jobId: string) =>
    apiClient.get<{ status: string; result?: AIExtractionResult; error?: string }>(
      `/ai-import/jobs/${jobId}`,
    ),
  confirm: (diagnosticId: string, data: Omit<AIExtractionResult, 'extraction_notes'>) =>
    apiClient.post<AIImportConfirmResult>(
      `/diagnostics/${diagnosticId}/ai-import/confirm`,
      data,
    ),
}
