import { create } from 'zustand'
import { getAnalysisHistory, deleteAnalysis, reanalyzeVideo } from '@/services/api'
import type { Analysis } from '@/types'

interface HistoryState {
  items: Analysis[]
  total: number
  page: number
  pageSize: number
  keyword: string
  statusFilter: string
  isLoading: boolean
  reanalyzingIds: Set<number>

  fetchHistory: (keyword?: string, status?: string, page?: number) => Promise<void>
  remove: (id: number) => Promise<void>
  reanalyze: (id: number) => Promise<number | null>
  setKeyword: (keyword: string) => void
  setStatusFilter: (status: string) => void
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  keyword: '',
  statusFilter: '',
  isLoading: false,
  reanalyzingIds: new Set(),

  fetchHistory: async (keyword?: string, status?: string, page?: number) => {
    set({ isLoading: true })
    try {
      const kw = keyword ?? get().keyword
      const st = status ?? get().statusFilter
      const pg = page ?? get().page
      const result = await getAnalysisHistory(kw || undefined, st || undefined, pg)
      set({ items: result.items, total: result.total, page: pg, isLoading: false })
    } catch {
      set({ isLoading: false })
    }
  },

  remove: async (id: number) => {
    await deleteAnalysis(id)
    const { fetchHistory } = get()
    await fetchHistory()
  },

  reanalyze: async (id: number) => {
    const { reanalyzingIds } = get()
    if (reanalyzingIds.has(id)) return null

    set({ reanalyzingIds: new Set([...reanalyzingIds, id]) })
    try {
      await reanalyzeVideo(id)
      return id
    } catch {
      return null
    } finally {
      const current = get().reanalyzingIds
      const next = new Set(current)
      next.delete(id)
      set({ reanalyzingIds: next })
    }
  },

  setKeyword: (keyword: string) => set({ keyword }),
  setStatusFilter: (statusFilter: string) => set({ statusFilter }),
}))
