import ffmpeg from 'fluent-ffmpeg'
import ffmpegStatic from 'ffmpeg-static'
import path from 'path'
import fs from 'fs'
import { config } from '../config.js'
import { getDb } from '../database.js'
import type { Frame, AnalysisStatus } from '../types.js'

if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic)
}

export function getFrameInterval(durationSec: number): number {
  if (config.frames.interval > 0) return config.frames.interval

  if (durationSec < 60) return 2
  if (durationSec <= 300) return 5
  if (durationSec <= 600) return 10
  if (durationSec <= 1800) return 15
  if (durationSec <= 3600) return 20
  return 30
}

export function getVideoDuration(videoPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) return reject(err)
      resolve(metadata.format.duration || 0)
    })
  })
}

export async function extractFrames(
  analysisId: number,
  videoPath: string,
  onProgress?: (percent: number) => void
): Promise<Frame[]> {
  const db = getDb()
  const duration = await getVideoDuration(videoPath)
  const interval = getFrameInterval(duration)
  const framesDir = config.frames.dir

  if (!fs.existsSync(framesDir)) {
    fs.mkdirSync(framesDir, { recursive: true })
  }

  const maxFrames = config.frames.maxFrames
  const totalFrames = Math.min(Math.floor(duration / interval), maxFrames)

  const outputPattern = path.join(framesDir, `analysis_${analysisId}_frame_%04d.jpg`)

  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions([
        `-vf`, `fps=1/${interval},scale=${config.frames.width}:-1`,
        `-q:v`, String(Math.round((100 - config.frames.quality) / 10 + 1)),
        `-frames:v`, String(totalFrames),
      ])
      .output(outputPattern)
      .on('progress', (progress) => {
        if (onProgress && progress.percent) {
          onProgress(Math.min(Math.round(progress.percent), 99))
        }
      })
      .on('end', () => {
        const insertFrame = db.prepare(
          'INSERT INTO frames (analysis_id, timestamp, image_path) VALUES (?, ?, ?)'
        )

        const frames: Frame[] = []
        const insertAll = db.transaction(() => {
          for (let i = 1; i <= totalFrames; i++) {
            const frameFilename = `analysis_${analysisId}_frame_${String(i).padStart(4, '0')}.jpg`
            const framePath = path.join(framesDir, frameFilename)
            if (fs.existsSync(framePath)) {
              const timestamp = (i - 1) * interval
              const result = insertFrame.run(analysisId, timestamp, framePath)
              frames.push({
                id: Number(result.lastInsertRowid),
                analysis_id: analysisId,
                timestamp,
                image_path: framePath,
              })
            }
          }
        })
        insertAll()

        resolve(frames)
      })
      .on('error', (err) => {
        reject(err)
      })
      .run()
  })
}

export function updateAnalysisStatus(id: number, status: AnalysisStatus, progress: number, errorMessage?: string): void {
  const db = getDb()
  const stmt = db.prepare(
    'UPDATE analyses SET status = ?, progress = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  )
  stmt.run(status, progress, errorMessage || null, id)
}
