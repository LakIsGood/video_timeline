import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Trash2, RotateCcw, Film, Clock, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { useHistoryStore } from '@/stores/useHistoryStore'
import ConfirmDialog from '@/components/ConfirmDialog'
import type { Analysis } from '@/types'

const STATUS_DISPLAY: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  queued: { label: '排队中', color: 'bg-slate-100 text-slate-600', icon: <Loader2 className="h-3 w-3 animate-spin" /> },
  extracting: { label: '帧提取中', color: 'bg-amber-100 text-amber-600', icon: <Loader2 className="h-3 w-3 animate-spin" /> },
  analyzing: { label: '分析中', color: 'bg-purple-100 text-purple-600', icon: <Loader2 className="h-3 w-3 animate-spin" /> },
  completed: { label: '已完成', color: 'bg-emerald-100 text-emerald-600', icon: <CheckCircle2 className="h-3 w-3" /> },
  failed: { label: '失败', color: 'bg-red-100 text-red-600', icon: <AlertCircle className="h-3 w-3" /> },
}

export default function History() {
  const navigate = useNavigate()
  const { items, total, keyword, statusFilter, isLoading, reanalyzingIds, fetchHistory, remove, reanalyze, setKeyword, setStatusFilter } = useHistoryStore()

  const [deleteTarget, setDeleteTarget] = useState<Analysis | null>(null)

  useEffect(() => {
    fetchHistory()
  }, [])

  const handleSearch = () => {
    fetchHistory(keyword, statusFilter)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch()
  }

  const handleReanalyze = async (id: number) => {
    const result = await reanalyze(id)
    if (result !== null) {
      navigate(`/analysis/${id}`)
    }
  }

  const handleDeleteConfirm = async () => {
    if (deleteTarget) {
      await remove(deleteTarget.id)
      setDeleteTarget(null)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-800">历史记录</h1>

      <div className="mb-6 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="搜索视频文件名..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => {
            setStatusFilter(e.target.value)
            fetchHistory(keyword, e.target.value)
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-300"
        >
          <option value="">全部状态</option>
          <option value="completed">已完成</option>
          <option value="failed">失败</option>
          <option value="analyzing">分析中</option>
        </select>
        <button
          onClick={handleSearch}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-600"
        >
          搜索
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <Film className="mb-3 h-12 w-12" />
          <p>暂无分析记录</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(item => {
            const statusDisplay = STATUS_DISPLAY[item.status] || STATUS_DISPLAY.queued
            const isReanalyzing = reanalyzingIds.has(item.id)
            return (
              <div
                key={item.id}
                className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-md"
              >
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100">
                  <Film className="h-5 w-5 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{item.video_filename}</p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(item.created_at)}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusDisplay.color}`}>
                      {statusDisplay.icon}
                      {statusDisplay.label}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.status === 'completed' && (
                    <>
                      <button
                        onClick={() => navigate(`/analysis/${item.id}`)}
                        className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-100"
                      >
                        查看结果
                      </button>
                      <button
                        onClick={() => handleReanalyze(item.id)}
                        disabled={isReanalyzing}
                        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${
                          isReanalyzing
                            ? 'cursor-not-allowed bg-slate-50 text-slate-300'
                            : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {isReanalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                        {isReanalyzing ? '分析中...' : '重新分析'}
                      </button>
                    </>
                  )}
                  {item.status === 'failed' && (
                    <button
                      onClick={() => handleReanalyze(item.id)}
                      disabled={isReanalyzing}
                      className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${
                        isReanalyzing
                          ? 'cursor-not-allowed bg-amber-50 text-amber-300'
                          : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                      }`}
                    >
                      {isReanalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                      {isReanalyzing ? '分析中...' : '重新分析'}
                    </button>
                  )}
                  <button
                    onClick={() => setDeleteTarget(item)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {total > 10 && (
        <div className="mt-6 text-center text-sm text-slate-400">
          共 {total} 条记录
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除确认"
        message={`确定要删除「${deleteTarget?.video_filename}」的分析记录吗？视频文件和分析数据将被永久删除，此操作不可撤销。`}
        confirmLabel="删除"
        cancelLabel="取消"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
