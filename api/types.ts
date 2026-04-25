export type AnalysisStatus = 'queued' | 'extracting' | 'analyzing' | 'completed' | 'failed'
export type EventCategory = 'key_moment' | 'narration' | 'scene_change' | 'data_display' | 'interaction'
export type Importance = 'high' | 'medium' | 'low'
export type LLMProvider = 'openai' | 'anthropic' | 'gemini' | 'deepseek' | 'ollama' | 'custom'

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
  analysis_id: number
  timestamp: number
  title: string
  event_description: string
  category: EventCategory
  importance: Importance
  is_key_frame: boolean
  segment_note: string | null
  frame_id: number | null
}

export interface Frame {
  id: number
  analysis_id: number
  timestamp: number
  image_path: string
}

export interface TimelineEventWithFrame extends TimelineEvent {
  frameUrl?: string
}

export interface AnalysisSummary {
  overview: string
  keyFindings: string[]
  duration: string
  eventCount: number
}

export interface AnalysisResult {
  id: number
  timeline: TimelineEventWithFrame[]
  summary: AnalysisSummary | null
  frames: Frame[]
}

export interface LLMResponse {
  timeline: {
    timestamp: number
    title: string
    description: string
    is_key_frame: boolean
    segment_note: string
    category: string
    importance: string
  }[]
  summary: {
    overview: string
    keyFindings: string[]
    duration: string
    eventCount: number
  }
  segmentSummary?: string
}
