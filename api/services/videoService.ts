import fs from 'fs'
import path from 'path'
import { getDb } from '../database.js'
import { config } from '../config.js'
import { extractFrames, getVideoDuration, updateAnalysisStatus } from './frameExtractor.js'
import { analyzeWithLLM } from './llmService.js'
import type { Analysis, AnalysisResult, TimelineEventWithFrame, Frame } from '../types.js'

export function createAnalysis(videoFilename: string, videoPath: string): number {
  const db = getDb()
  const stmt = db.prepare(
    'INSERT INTO analyses (video_filename, video_path, status, progress) VALUES (?, ?, ?, ?)'
  )
  const result = stmt.run(videoFilename, videoPath, 'queued', 0)
  return Number(result.lastInsertRowid)
}

export function getAnalysisById(id: number): Analysis | undefined {
  const db = getDb()
  return db.prepare('SELECT * FROM analyses WHERE id = ?').get(id) as Analysis | undefined
}

export function getAnalysisStatus(id: number): { status: string; progress: number; message: string } | null {
  const analysis = getAnalysisById(id)
  if (!analysis) return null

  const messages: Record<string, string> = {
    queued: '排队等待处理...',
    extracting: '正在提取视频帧...',
    analyzing: 'AI 正在分析视频内容...',
    completed: '分析完成！',
    failed: analysis.error_message || '分析失败',
  }

  return {
    status: analysis.status,
    progress: analysis.progress,
    message: messages[analysis.status] || '',
  }
}

export function getAnalysisResult(id: number): AnalysisResult | null {
  const db = getDb()
  const analysis = getAnalysisById(id)
  if (!analysis) return null

  const events = db.prepare(
    'SELECT * FROM timeline_events WHERE analysis_id = ? ORDER BY timestamp ASC'
  ).all(id) as TimelineEventWithFrame[]

  const frames = db.prepare(
    'SELECT * FROM frames WHERE analysis_id = ? ORDER BY timestamp ASC'
  ).all(id) as Frame[]

  events.forEach(event => {
    (event as any).is_key_frame = Boolean(event.is_key_frame)
    if (event.frame_id) {
      const frame = frames.find(f => f.id === event.frame_id)
      if (frame) {
        event.frameUrl = `/api/frames/${path.basename(frame.image_path)}`
      }
    }
  })

  let summary = null
  if (analysis.summary_overview) {
    const keyFindings = analysis.summary_key_findings
      ? JSON.parse(analysis.summary_key_findings)
      : []
    summary = {
      overview: analysis.summary_overview,
      keyFindings,
      duration: '',
      eventCount: events.length,
    }
  }

  return {
    id: analysis.id,
    timeline: events,
    summary,
    frames,
  }
}

export function getAnalysisHistory(keyword?: string, status?: string, page = 1, pageSize = 10): { items: Analysis[]; total: number } {
  const db = getDb()
  let whereClause = '1=1'
  const params: (string | number)[] = []

  if (keyword) {
    whereClause += ' AND video_filename LIKE ?'
    params.push(`%${keyword}%`)
  }
  if (status) {
    whereClause += ' AND status = ?'
    params.push(status)
  }

  const total = (db.prepare(`SELECT COUNT(*) as count FROM analyses WHERE ${whereClause}`).get(...params) as { count: number }).count

  const offset = (page - 1) * pageSize
  const items = db.prepare(
    `SELECT * FROM analyses WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).all(...params, pageSize, offset) as Analysis[]

  return { items, total }
}

export function resetAnalysis(id: number): boolean {
  const db = getDb()
  const analysis = getAnalysisById(id)
  if (!analysis) return false

  const frames = db.prepare('SELECT * FROM frames WHERE analysis_id = ?').all(id) as Frame[]
  frames.forEach(frame => {
    if (fs.existsSync(frame.image_path)) {
      fs.unlinkSync(frame.image_path)
    }
  })

  db.prepare('DELETE FROM timeline_events WHERE analysis_id = ?').run(id)
  db.prepare('DELETE FROM frames WHERE analysis_id = ?').run(id)
  db.prepare(
    'UPDATE analyses SET status = ?, progress = ?, summary_overview = NULL, summary_key_findings = NULL, error_message = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run('queued', 0, id)

  return true
}

export function deleteAnalysis(id: number): boolean {
  const db = getDb()
  const analysis = getAnalysisById(id)
  if (!analysis) return false

  if (fs.existsSync(analysis.video_path)) {
    fs.unlinkSync(analysis.video_path)
  }

  const frames = db.prepare('SELECT * FROM frames WHERE analysis_id = ?').all(id) as Frame[]
  frames.forEach(frame => {
    if (fs.existsSync(frame.image_path)) {
      fs.unlinkSync(frame.image_path)
    }
  })

  db.prepare('DELETE FROM timeline_events WHERE analysis_id = ?').run(id)
  db.prepare('DELETE FROM frames WHERE analysis_id = ?').run(id)
  db.prepare('DELETE FROM analyses WHERE id = ?').run(id)

  return true
}

export async function processAnalysis(analysisId: number): Promise<void> {
  const analysis = getAnalysisById(analysisId)
  if (!analysis) return

  try {
    updateAnalysisStatus(analysisId, 'extracting', 5)

    const duration = await getVideoDuration(analysis.video_path)

    const frames = await extractFrames(analysisId, analysis.video_path, (percent) => {
      const progress = 5 + Math.round(percent * 0.35)
      updateAnalysisStatus(analysisId, 'extracting', progress)
    })

    updateAnalysisStatus(analysisId, 'analyzing', 40)

    const result = await analyzeWithLLM(frames, duration, (batchIndex, totalBatches) => {
      const batchProgress = Math.round((batchIndex / totalBatches) * 100)
      const progress = 40 + Math.round(batchProgress * 0.55)
      updateAnalysisStatus(analysisId, 'analyzing', Math.min(progress, 95))
    })

    const db = getDb()
    const insertEvent = db.prepare(
      'INSERT INTO timeline_events (analysis_id, timestamp, title, event_description, category, importance, is_key_frame, segment_note, frame_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )

    const saveResults = db.transaction(() => {
      for (const event of result.timeline) {
        const closestFrame = frames.reduce((prev, curr) =>
          Math.abs(curr.timestamp - event.timestamp) < Math.abs(prev.timestamp - event.timestamp) ? curr : prev
        )
        insertEvent.run(
          analysisId,
          event.timestamp,
          event.title,
          event.description,
          event.category,
          event.importance,
          event.is_key_frame ? 1 : 0,
          event.segment_note || null,
          closestFrame?.id || null
        )
      }

      db.prepare(
        'UPDATE analyses SET summary_overview = ?, summary_key_findings = ?, status = ?, progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      ).run(
        result.summary.overview,
        JSON.stringify(result.summary.keyFindings),
        'completed',
        100,
        analysisId
      )
    })
    saveResults()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    updateAnalysisStatus(analysisId, 'failed', 0, message)
  }
}
