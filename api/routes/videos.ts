import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { config } from '../config.js'
import { getAnalysisById } from '../services/videoService.js'
import {
  createAnalysis,
  getAnalysisStatus,
  getAnalysisResult,
  getAnalysisHistory,
  deleteAnalysis,
  resetAnalysis,
  processAnalysis,
} from '../services/videoService.js'

const router = Router()

if (!fs.existsSync(config.upload.dir)) {
  fs.mkdirSync(config.upload.dir, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.upload.dir)
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
    cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: config.upload.maxFileSize },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['.mp4', '.mov', '.avi', '.webm', '.mkv']
    const ext = path.extname(file.originalname).toLowerCase()
    if (allowedTypes.includes(ext)) {
      cb(null, true)
    } else {
      cb(new Error(`Unsupported file type: ${ext}`))
    }
  },
})

router.post('/upload', upload.single('video'), async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, error: 'No video file provided' })
      return
    }

    const analysisId = createAnalysis(req.file.originalname, req.file.path)

    processAnalysis(analysisId).catch(err => {
      console.error(`Analysis ${analysisId} failed:`, err)
    })

    res.json({ success: true, data: { id: analysisId, status: 'queued' } })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.get('/history', (req: Request, res: Response): void => {
  const keyword = req.query.keyword as string | undefined
  const status = req.query.status as string | undefined
  const page = parseInt(req.query.page as string, 10) || 1
  const pageSize = parseInt(req.query.pageSize as string, 10) || 10

  const result = getAnalysisHistory(keyword, status, page, pageSize)
  res.json({ success: true, data: result })
})

router.get('/:id/video', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)
  const analysis = getAnalysisById(id)
  if (!analysis || !fs.existsSync(analysis.video_path)) {
    res.status(404).json({ success: false, error: 'Video not found' })
    return
  }

  const videoPath = analysis.video_path
  const stat = fs.statSync(videoPath)
  const fileSize = stat.size
  const range = req.headers.range

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-')
    const start = parseInt(parts[0], 10)
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1
    const chunkSize = end - start + 1

    const fileStream = fs.createReadStream(videoPath, { start, end })
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4',
    })
    fileStream.pipe(res)
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
    })
    fs.createReadStream(videoPath).pipe(res)
  }
})

router.get('/:id/status', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)
  const status = getAnalysisStatus(id)
  if (!status) {
    res.status(404).json({ success: false, error: 'Analysis not found' })
    return
  }
  res.json({ success: true, data: status })
})

router.get('/:id/result', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)
  const result = getAnalysisResult(id)
  if (!result) {
    res.status(404).json({ success: false, error: 'Analysis not found' })
    return
  }
  res.json({ success: true, data: result })
})

router.delete('/:id', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)
  const deleted = deleteAnalysis(id)
  if (!deleted) {
    res.status(404).json({ success: false, error: 'Analysis not found' })
    return
  }
  res.json({ success: true, message: 'Analysis deleted' })
})

router.post('/:id/reanalyze', async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id, 10)
  const analysis = getAnalysisStatus(id)
  if (!analysis) {
    res.status(404).json({ success: false, error: 'Analysis not found' })
    return
  }

  if (!resetAnalysis(id)) {
    res.status(500).json({ success: false, error: 'Failed to reset analysis' })
    return
  }

  processAnalysis(id).catch(err => {
    console.error(`Re-analysis ${id} failed:`, err)
  })

  res.json({ success: true, data: { id, status: 'queued' } })
})

export default router
