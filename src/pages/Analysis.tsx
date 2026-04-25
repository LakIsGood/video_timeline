import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { ArrowLeft, FileText, ChevronDown, ChevronUp } from 'lucide-react'
import VideoPlayer from '@/components/VideoPlayer'
import Timeline from '@/components/Timeline'
import AnalysisStatusBar from '@/components/AnalysisStatusBar'
import { useAnalysisStore } from '@/stores/useAnalysisStore'
import { reanalyzeVideo } from '@/services/api'
import type { AnalysisStatus } from '@/types'

export default function Analysis() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const analysisId = Number(id)
  const { status, progress, message, result, pollStatus } = useAnalysisStore()
  const [currentTimestamp, setCurrentTimestamp] = useState(0)
  const [summaryExpanded, setSummaryExpanded] = useState(true)

  useEffect(() => {
    if (!analysisId) return
    pollStatus(analysisId)
  }, [analysisId])

  const handleRetry = async () => {
    await reanalyzeVideo(analysisId)
    pollStatus(analysisId)
  }

  const handleEventClick = (timestamp: number) => {
    setCurrentTimestamp(timestamp)
  }

  const videoSrc = `/api/videos/${analysisId}/video`

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <button
        onClick={() => navigate('/')}
        className="mb-4 flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" />
        返回首页
      </button>

      {status && status !== 'completed' ? (
        <AnalysisStatusBar
          status={status as AnalysisStatus}
          progress={progress}
          message={message}
          onRetry={handleRetry}
        />
      ) : result ? (
        <div className="flex gap-6">
          <div className="flex-1 min-w-0">
            <VideoPlayer
              src={videoSrc}
              currentTime={currentTimestamp}
              onTimeUpdate={setCurrentTimestamp}
            />

            {result.summary && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-white">
                <button
                  onClick={() => setSummaryExpanded(!summaryExpanded)}
                  className="flex w-full items-center justify-between px-5 py-3"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-indigo-500" />
                    <span className="text-sm font-semibold text-slate-800">分析总结</span>
                  </div>
                  {summaryExpanded ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {summaryExpanded && (
                  <div className="border-t border-slate-100 px-5 py-4">
                    <p className="text-sm leading-relaxed text-slate-600">
                      {result.summary.overview}
                    </p>
                    {result.summary.keyFindings.length > 0 && (
                      <div className="mt-3">
                        <h4 className="mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">关键发现</h4>
                        <ul className="space-y-1.5">
                          {result.summary.keyFindings.map((finding, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-sm text-slate-600">
                              <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-indigo-400" />
                              {finding}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="w-96 flex-shrink-0">
            <div className="sticky top-20 h-[calc(100vh-6rem)] overflow-hidden rounded-xl border border-slate-200 bg-white">
              <Timeline
                events={result.timeline}
                currentTimestamp={currentTimestamp}
                onEventClick={handleEventClick}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-20">
          <p className="text-slate-400">加载中...</p>
        </div>
      )}
    </div>
  )
}
