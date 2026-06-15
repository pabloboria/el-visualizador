// ── Dominio principal ──────────────────────────────────────────────────────────

export interface User {
  id: string
  email: string
  full_name: string | null
  role: 'admin' | 'client'
  company_id: string | null
  created_at: string
}

export interface AuthToken {
  access_token: string
  token_type: string
  user: User
}

export interface Company {
  id: string
  name: string
  sector: string | null
  employees_count: number | null
  annual_revenue: number | null
  location: string | null
  website: string | null
  contact_name: string | null
  contact_role: string | null
  contact_email: string | null
  contact_phone: string | null
  notes: string | null
  logo_url: string | null
  primary_color: string | null
  accent_color: string | null
  created_at: string
  updated_at: string
}

export interface Diagnostic {
  id: string
  company_id: string
  name: string
  status: 'draft' | 'in_progress' | 'completed' | 'presented'
  executive_summary: string | null
  total_inefficiency_cost: number | null
  total_savings_potential: number | null
  total_revenue_leakage: number | null
  opening_hook: string | null
  mandate_description: string | null
  presentation_steps: PresentationStep[] | null
  start_date: string | null
  end_date: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface PresentationStep {
  id: string
  type: 'hook' | 'mandate' | 'process' | 'ops_canvas' | 'heatmap' | 'leakages' | 'errors' | 'simulator' | 'money_slide' | 'close' | 'scalability' | 'race_live' | 'insights'
  title: string
  process_id?: string
  consultant_note?: string
  order: number
}

export interface DiagnosticSummary {
  diagnostic_id: string
  company_name: string
  total_inefficiency_cost: number
  total_savings_potential: number
  total_revenue_leakage: number
  processes_count: number
  hours_week_manual: number
  opportunities_count: number
  global_dup_percent: number | null
  spof_steps_count?: number
  has_uncomputed_roi?: boolean
  executive_summary?: string | null
}

export interface Process {
  id: string
  diagnostic_id: string
  name: string
  description: string | null
  engine: 'captacion' | 'entrega' | 'soporte' | null
  layer: 'external' | 'intermediate' | 'core' | null
  process_type: 'manual' | 'semi_automated' | 'automated' | null
  frequency: string | null
  volume_per_period: number | null
  total_hours_week: number | null
  people_involved: number | null
  error_rate_monthly: number | null
  avg_error_cost: number | null
  avg_cycle_time_hours: number | null
  target_hours_week: number | null
  target_error_rate_monthly: number | null
  target_cycle_time_hours: number | null
  target_people_involved: number | null
  target_process_type: string | null
  annual_cost_hours: number | null
  annual_cost_errors: number | null
  annual_cost_opportunity: number | null
  total_annual_cost: number | null
  customer_wait_days: number | null
  customer_impact_description: string | null
  customer_abandonment_rate: number | null
  customer_cost_per_abandonment: number | null
  growth_bottleneck_at_percent: number | null
  growth_extra_cost_description: string | null
  position_x: number
  position_y: number
  is_priority: boolean
  priority_order: number | null
  created_at: string
  updated_at: string
}

export interface ProcessFull extends Process {
  steps: ProcessStep[]
}

// Tipos enriquecidos para el flujo visual
export interface StepPersonInline {
  id: string
  person_name: string | null
  person_role: string | null
  hourly_cost: number | null
  hours_week_on_step: number | null
  is_only_person: boolean
}

export interface ApplicationInline {
  id: string
  name: string
  category: string | null
  icon_url: string | null
  color: string | null
  has_api: boolean | null
}

export interface StepApplicationInline {
  id: string
  application_id: string
  usage_type: string | null
  duplicate_percentage: number | null
  application: ApplicationInline | null
  data_entered: Array<{ field_name: string; is_duplicate: boolean }> | null
}

export interface ProcessStepRich extends ProcessStep {
  persons: StepPersonInline[]
  applications: StepApplicationInline[]
}

export interface ProcessFlowData extends Process {
  steps: ProcessStepRich[]
  data_flows: DataFlow[]
}

export interface ProcessStep {
  id: string
  process_id: string
  step_order: number
  name: string
  description: string | null
  is_manual: boolean
  is_decision_point: boolean
  is_bottleneck: boolean
  is_error_prone: boolean
  is_single_point_of_failure: boolean
  avg_duration_minutes: number | null
  wait_time_minutes: number | null
  input_data: Record<string, unknown> | null
  output_data: Record<string, unknown> | null
  to_be_is_manual: boolean | null
  to_be_is_automated: boolean
  to_be_is_eliminated: boolean
  to_be_duration_minutes: number | null
  to_be_description: string | null
  position_x: number
  position_y: number
  created_at: string
}

export interface Application {
  id: string
  diagnostic_id: string
  name: string
  category: 'erp' | 'crm' | 'communication' | 'spreadsheet' | 'custom' | 'paper' | null
  is_core: boolean
  has_api: boolean | null
  monthly_cost: number | null
  notes: string | null
  icon_url: string | null
  color: string | null
  created_at: string
}

export interface StepApplication {
  id: string
  step_id: string
  application_id: string
  usage_type: 'input' | 'output' | 'both' | 'manual_entry' | null
  data_entered: Array<{ field_name: string; is_duplicate: boolean }> | null
  duplicate_percentage: number | null
  notes: string | null
  application?: Application
}

export interface StepPerson {
  id: string
  step_id: string
  person_role: string | null
  person_name: string | null
  hourly_cost: number | null
  hours_week_on_step: number | null
  is_only_person: boolean
  notes: string | null
}

export interface DataFlow {
  id: string
  process_id: string
  from_step_id: string | null
  to_step_id: string | null
  data_name: string | null
  is_manual_transfer: boolean
  is_duplicate_entry: boolean
  transfer_method: 'copy_paste' | 'email' | 'verbal' | 'api' | 'automatic' | null
  latency_hours: number | null
  error_risk: 'low' | 'medium' | 'high' | null
  notes: string | null
  created_at: string
}

export interface ProcessOverlap {
  id: string
  diagnostic_id: string
  process_a_id: string
  process_b_id: string
  step_a_id: string | null
  step_b_id: string | null
  overlap_type: 'task_overlap' | 'data_overlap' | 'broken_chain' | null
  description: string | null
  combined_hours_week: number | null
  combined_annual_cost: number | null
  created_at: string
}

export interface RevenueLeakage {
  id: string
  diagnostic_id: string
  name: string
  category: 'unbilled_hours' | 'lost_leads' | 'lost_renewals' | 'uncollected' | 'unbilled_services' | 'uncontrolled_discounts' | null
  description: string | null
  monthly_amount: number | null
  annual_amount: number | null
  evidence: string | null
  is_recoverable: boolean
  recovery_percentage: number | null
  created_at: string
}

export interface Opportunity {
  id: string
  diagnostic_id: string
  process_id: string | null
  name: string
  description: string | null
  opportunity_type: 'quick_win' | 'strategic' | 'nice_to_have' | null
  engine: string | null
  layer: string | null
  impact_score: number | null
  effort_score: number | null
  estimated_weeks: number | null
  status: string
  priority_order: number | null
  evidence_quotes: string[] | null
  created_at: string
  updated_at: string
}

export interface ROICalculation {
  id: string
  opportunity_id: string
  hours_saved_week: number | null
  hourly_cost_profile: number | null
  annual_hours_saving: number | null
  annual_cost_saving: number | null
  errors_reduced_monthly: number | null
  avg_error_cost: number | null
  annual_error_saving: number | null
  opportunities_recovered_monthly: number | null
  avg_opportunity_value: number | null
  annual_opportunity_value: number | null
  productive_hours_freed_week: number | null
  value_per_freed_hour: number | null
  annual_revenue_uplift: number | null
  annual_leakage_recovered: number | null
  total_annual_savings: number | null
  total_annual_value: number | null
  investment_amount: number | null
  monthly_operational_cost: number | null
  payback_months: number | null
  roi_year1_percent: number | null
  created_at: string
  updated_at: string
}

export interface HeatmapData {
  persons: HeatmapPerson[]
  tasks: HeatmapTask[]
  cells: HeatmapCell[]
}

export interface HeatmapPerson {
  key: string
  name: string | null
  role: string | null
  hourly_cost: number
  is_only_person: boolean
  total_hours_week: number
  automatable_percent: number
}

export interface HeatmapTask {
  id: string
  name: string
  process_name: string
  is_bottleneck: boolean
  is_single_point_of_failure: boolean
  is_error_prone: boolean
  to_be_is_automated: boolean
  to_be_is_eliminated: boolean
}

export interface HeatmapCell {
  person_key: string
  task_id: string
  hours_week: number
}

export interface SimulationResult {
  rows: SimulationRow[]
  totals: SimulationTotals
  cumulative_24m: CumulativePoint[]
}

export interface SimulationRow {
  opportunity_id: string
  name: string
  investment: number
  annual_savings: number
  revenue_uplift: number
  leakage_recovered: number
  total_value: number
  payback_months: number
}

export interface SimulationTotals {
  investment: number
  annual_savings: number
  revenue_uplift: number
  leakage_recovered: number
  total_value: number
  payback_months: number
  roi_year1_percent: number
}

export interface CumulativePoint {
  month: number
  net_value: number
  cumulative_savings: number
}

export interface Interview {
  id: string
  diagnostic_id: string
  interviewee_name: string
  interviewee_role: string | null
  interviewee_department: string | null
  interview_type: 'executive' | 'operative' | 'validation' | null
  interview_date: string | null
  duration_minutes: number | null
  pain_points: Array<{ description: string; impact_hours_week: number; impact_euros_month: number }> | null
  workflow_observations: string | null
  opportunities_detected: unknown[] | null
  key_quotes: string[] | null
  data_credibility: 'high' | 'medium' | 'low' | null
  follow_up_needed: boolean
  follow_up_notes: string | null
  raw_notes: string | null
  created_at: string
}

// ── AI Import Types ──────────────────────────────────────────────────────────

export type ConfidenceLevel = 'high' | 'medium' | 'low'

export interface AIExtractedStepPerson {
  person_name: string | null
  person_role: string | null
  hourly_cost: number | null
  hours_week_on_step: number | null
  is_only_person: boolean
}

export interface AIExtractedStep {
  step_order: number
  name: string
  description: string | null
  is_manual: boolean
  is_bottleneck: boolean
  is_error_prone: boolean
  is_decision_point: boolean
  is_single_point_of_failure: boolean
  avg_duration_minutes: number | null
  wait_time_minutes: number | null
  to_be_is_automated: boolean
  to_be_is_eliminated: boolean
  to_be_duration_minutes: number | null
  to_be_description: string | null
  confidence: ConfidenceLevel
  persons: AIExtractedStepPerson[]
}

export interface AIExtractedDataFlow {
  from_step_index: number | null
  to_step_index: number | null
  data_name: string | null
  is_manual_transfer: boolean
  is_duplicate_entry: boolean
  transfer_method: 'copy_paste' | 'email' | 'verbal' | 'api' | 'automatic' | null
  latency_hours: number | null
  error_risk: 'low' | 'medium' | 'high' | null
  confidence: ConfidenceLevel
}

export interface AIExtractedProcess {
  name: string
  description: string | null
  engine: 'captacion' | 'entrega' | 'soporte' | null
  layer: 'external' | 'intermediate' | 'core' | null
  process_type: 'manual' | 'semi_automated' | 'automated' | null
  total_hours_week: number | null
  people_involved: number | null
  error_rate_monthly: number | null
  avg_error_cost: number | null
  avg_cycle_time_hours: number | null
  frequency: string | null
  volume_per_period: number | null
  customer_wait_days: number | null
  customer_abandonment_rate: number | null
  customer_cost_per_abandonment: number | null
  customer_impact_description: string | null
  growth_bottleneck_at_percent: number | null
  target_hours_week: number | null
  target_error_rate_monthly: number | null
  target_cycle_time_hours: number | null
  target_people_involved: number | null
  target_process_type: 'manual' | 'semi_automated' | 'automated' | null
  confidence: ConfidenceLevel
  steps: AIExtractedStep[]
  data_flows: AIExtractedDataFlow[]
}

export interface AIExtractedApplication {
  name: string
  category: Application['category'] | null
  is_core: boolean
  has_api: boolean | null
  monthly_cost: number | null
  confidence: ConfidenceLevel
}

export interface AIExtractedOpportunity {
  name: string
  description: string | null
  opportunity_type: 'quick_win' | 'strategic' | 'nice_to_have' | null
  engine: string | null
  layer: string | null
  impact_score: number | null
  effort_score: number | null
  estimated_weeks: number | null
  process_name: string | null
  confidence: ConfidenceLevel
  investment_amount: number | null
  monthly_operational_cost: number | null
  annual_cost_saving: number | null
  annual_revenue_uplift: number | null
  annual_leakage_recovered: number | null
  payback_months: number | null
  evidence_quotes?: string[]
}

export interface AIExtractedLeakage {
  name: string
  category: RevenueLeakage['category'] | null
  description: string | null
  monthly_amount: number | null
  evidence: string | null
  is_recoverable: boolean
  recovery_percentage: number | null
  confidence: ConfidenceLevel
}

export interface AIExtractedInterview {
  interviewee_name: string
  interviewee_role: string | null
  interviewee_department: string | null
  interview_type: Interview['interview_type'] | null
  duration_minutes: number | null
  data_credibility: 'high' | 'medium' | 'low' | null
  pain_points: Array<{ description: string; impact_hours_week: number; impact_euros_month: number }>
  workflow_observations: string | null
  key_quotes: string[]
  raw_notes: string | null
  confidence: ConfidenceLevel
}

export interface AIExtractionResult {
  processes: AIExtractedProcess[]
  applications: AIExtractedApplication[]
  opportunities: AIExtractedOpportunity[]
  leakages: AIExtractedLeakage[]
  interviews: AIExtractedInterview[]
  extraction_notes: string | null
}

export interface AIImportConfirmResult {
  processes_created: number
  steps_created: number
  data_flows_created: number
  applications_created: number
  opportunities_created: number
  leakages_created: number
  interviews_created: number
}

// ── Insights ─────────────────────────────────────────────────────────────────

export type InsightType =
  | 'cross_process'
  | 'person_risk'
  | 'error_cascade'
  | 'duplicate_hotspot'
  | 'growth_cliff'
  | 'financial_leak'

export type InsightSeverity = 'critical' | 'high' | 'medium'

export interface Insight {
  id: string
  type: InsightType
  severity: InsightSeverity
  headline: string
  evidence: string
  opportunity_link_id: string | null
  process_ids: string[]
  quantified_impact: number | null
}

export interface DiagnosticInsights {
  generated_at: string
  insights: Insight[]
}
