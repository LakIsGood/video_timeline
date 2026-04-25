import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react'
import type { AnalysisStatus } from '@/types'

interface AnalysisStatusProps {
  status: AnalysisStatus
  progress: number
  message: string
  onRetry?: () => void
}

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string }> = {
  queued: {
    icon: <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />,
    color: 'text-indigo-600',
  },
  extracting: {
    icon: <Loader2 className="h-8 w-8 animate-spin text-amber-500" />,
    color: 'text-amber-600',
  },
  analyzing: {
    icon: <Loader2 className="h-8 w-8 animate-spin text-purple-500" />,
    color: 'text-purple-600',
  },
  completed: {
    icon: <CheckCircle2 className="h-8 w-8 text-emerald-500" />,
    color: 'text-emerald-600',
  },
  failed: {
    icon: <AlertCircle className="h-8 w-8 text-red-500" />,
    color: 'text-red-600',
  },
}

export default function AnalysisStatusBar({ status, progress, message, onRetry }: AnalysisStatusProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.queued

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12">
      {config.icon}
      <p className={`mt-4 text-lg font-medium ${config.color}`}>{message}</p>

      {status !== 'completed' && status !== 'failed' && (
        <div className="mt-4 w-64">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-center text-xs text-slate-400">{progress}%</p>
        </div>
      )}

      {status === 'failed' && onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 rounded-lg bg-indigo-500 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-600"
        >
          重新分析
        </button>
      )}
    </div>
  )
}
