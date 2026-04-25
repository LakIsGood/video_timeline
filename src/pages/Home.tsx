import { useNavigate } from 'react-router-dom'
import { Film, Sparkles, Zap, Clock } from 'lucide-react'
import UploadZone from '@/components/UploadZone'
import { useAnalysisStore } from '@/stores/useAnalysisStore'

export default function Home() {
  const navigate = useNavigate()
  const { upload, pollStatus } = useAnalysisStore()

  const handleUpload = async (file: File) => {
    try {
      const id = await upload(file)
      navigate(`/analysis/${id}`)
      pollStatus(id)
    } catch (error) {
      console.error('Upload failed:', error)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-12 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-4 py-1.5 text-sm font-medium text-indigo-600">
          <Sparkles className="h-4 w-4" />
          AI 驱动的视频分析
        </div>
        <h1 className="mb-4 text-4xl font-bold text-slate-800">
          视频智能分析
          <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
            {' '}时间轴
          </span>
        </h1>
        <p className="mx-auto max-w-xl text-lg text-slate-500">
          上传视频，AI 自动提取关键帧并分析内容，生成结构化时间轴和分析总结
        </p>
      </div>

      <div className="mb-12">
        <UploadZone onUpload={handleUpload} isUploading={false} />
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
            <Film className="h-6 w-6 text-indigo-500" />
          </div>
          <h3 className="mb-1 text-sm font-semibold text-slate-800">上传视频</h3>
          <p className="text-xs text-slate-400">支持 MP4/MOV/AVI/WebM 格式</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50">
            <Zap className="h-6 w-6 text-purple-500" />
          </div>
          <h3 className="mb-1 text-sm font-semibold text-slate-800">AI 分析</h3>
          <p className="text-xs text-slate-400">多模态大模型智能识别</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50">
            <Clock className="h-6 w-6 text-emerald-500" />
          </div>
          <h3 className="mb-1 text-sm font-semibold text-slate-800">时间轴</h3>
          <p className="text-xs text-slate-400">结构化事件节点与总结</p>
        </div>
      </div>
    </div>
  )
}
