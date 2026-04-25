export type AnalysisStatus = 'queued' | 'extracting' | 'analyzing' | 'completed' | 'failed'
export type EventCategory = 'key_moment' | 'narration' | 'scene_change' | 'data_display' | 'interaction'
export type Importance = 'high' | 'medium' | 'low'

export interface Analysis {
  id: number
  video_filename: string
  video_path: string
  status: AnalysisStatus
  progress: number
  summary_overview: string | null
  summary_key_findings: string | null
  error_message: string | null
  created_at: string
  updated_at: string
}

export interface TimelineEvent {
  id: number
  timestamp: number
  title: string
  event_description: string
  category: EventCategory
  importance: Importance
  is_key_frame: boolean
  segment_note: string | null
  frameUrl?: string
}

export interface Frame {
  id: number
  analysis_id: number
  timestamp: number
  image_path: string
}

export interface AnalysisSummary {
  overview: string
  keyFindings: string[]
  duration: string
  eventCount: number
}

export interface AnalysisResult {
  id: number
  timeline: TimelineEvent[]
  summary: AnalysisSummary | null
  frames: Frame[]
}

export interface HistoryResult {
  items: Analysis[]
  total: number
}

export const CATEGORY_CONFIG: Record<EventCategory, { label: string; color: string; bgColor: string }> = {
  key_moment: { label: '关键转折', color: 'text-red-600', bgColor: 'bg-red-100' },
  narration: { label: '内容讲解', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  scene_change: { label: '场景切换', color: 'text-amber-600', bgColor: 'bg-amber-100' },
  data_display: { label: '数据展示', color: 'text-emerald-600', bgColor: 'bg-emerald-100' },
  interaction: { label: '互动环节', color: 'text-purple-600', bgColor: 'bg-purple-100' },
}

export const IMPORTANCE_CONFIG: Record<Importance, { label: string; dotSize: string; fontWeight: string }> = {
  high: { label: '高', dotSize: 'w-4 h-4', fontWeight: 'font-semibold' },
  medium: { label: '中', dotSize: 'w-3 h-3', fontWeight: 'font-normal' },
  low: { label: '低', dotSize: 'w-2 h-2', fontWeight: 'font-light' },
}
