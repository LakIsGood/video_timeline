import { useCallback, useState } from 'react'
import { Upload, Film, X } from 'lucide-react'

interface UploadZoneProps {
  onUpload: (file: File) => void
  isUploading: boolean
}

const ACCEPTED_TYPES = ['.mp4', '.mov', '.avi', '.webm', '.mkv']
const MAX_SIZE_MB = 2048

export default function UploadZone({ onUpload, isUploading }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  const validateFile = (file: File): string | null => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!ACCEPTED_TYPES.includes(ext)) {
      return `不支持的文件格式: ${ext}，请上传 MP4/MOV/AVI/WebM 格式的视频`
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return `文件大小超过限制（最大 ${MAX_SIZE_MB}MB）`
    }
    return null
  }

  const handleFile = useCallback((file: File) => {
    const err = validateFile(file)
    if (err) {
      setError(err)
      return
    }
    setError(null)
    setSelectedFile(file)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleSubmit = () => {
    if (selectedFile) {
      onUpload(selectedFile)
      setSelectedFile(null)
    }
  }

  const clearFile = () => {
    setSelectedFile(null)
    setError(null)
  }

  return (
    <div className="w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-200 ${
          isDragging
            ? 'border-indigo-400 bg-indigo-50'
            : 'border-slate-300 bg-white hover:border-indigo-300 hover:bg-slate-50'
        }`}
        onClick={() => document.getElementById('video-input')?.click()}
      >
        <input
          id="video-input"
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          onChange={handleInputChange}
          className="hidden"
        />

        {selectedFile ? (
          <div className="flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-4 py-2">
              <Film className="h-5 w-5 text-indigo-500" />
              <span className="text-sm font-medium text-indigo-700">{selectedFile.name}</span>
              <span className="text-xs text-indigo-400">
                ({(selectedFile.size / 1024 / 1024).toFixed(1)} MB)
              </span>
              <button onClick={clearFile} className="ml-1 rounded-full p-0.5 hover:bg-indigo-100">
                <X className="h-4 w-4 text-indigo-400" />
              </button>
            </div>
            <button
              onClick={handleSubmit}
              disabled={isUploading}
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 px-8 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-all hover:shadow-xl hover:shadow-indigo-300 disabled:opacity-50"
            >
              {isUploading ? '上传中...' : '开始分析'}
            </button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-purple-100">
              <Upload className="h-7 w-7 text-indigo-500" />
            </div>
            <p className="text-base font-medium text-slate-700">拖拽视频文件到此处，或点击选择</p>
            <p className="mt-1 text-sm text-slate-400">
              支持 MP4、MOV、AVI、WebM 格式，最大 {MAX_SIZE_MB}MB
            </p>
          </>
        )}
      </div>

      {error && (
        <p className="mt-2 text-sm text-red-500">{error}</p>
      )}
    </div>
  )
}
