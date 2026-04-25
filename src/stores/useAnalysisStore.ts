import { create } from 'zustand'
import { uploadVideo, getAnalysisStatus, getAnalysisResult } from '@/services/api'
import type { AnalysisResult, AnalysisStatus } from '@/types'

interface AnalysisState {
  currentId: number | null
  status: AnalysisStatus | null
  progress: number
  message: string
  result: AnalysisResult | null
  isUploading: boolean
  uploadProgress: number

  upload: (file: File) => Promise<number>
  pollStatus: (id: number) => Promise<void>
  fetchResult: (id: number) => Promise<void>
  reset: () => void
}

export const useAnalysisStore = create<AnalysisState>((set, get) => ({
  currentId: null,
  status: null,
  progress: 0,
  message: '',
  result: null,
  isUploading: false,
  uploadProgress: 0,

  upload: async (file: File) => {
    set({ isUploading: true, uploadProgress: 0, result: null, status: null, progress: 0 })
    try {
      const data = await uploadVideo(file)
      set({ currentId: data.id, status: 'queued', isUploading: false })
      return data.id
    } catch (error) {
      set({ isUploading: false })
      throw error
    }
  },

  pollStatus: async (id: number) => {
    const poll = async () => {
      const statusData = await getAnalysisStatus(id)
      set({
        status: statusData.status as AnalysisStatus,
        progress: statusData.progress,
        message: statusData.message,
      })

      if (statusData.status === 'completed') {
        await get().fetchResult(id)
        return
      }

      if (statusData.status === 'failed') {
        return
      }

      setTimeout(poll, 2000)
    }
    await poll()
  },

  fetchResult: async (id: number) => {
    const result = await getAnalysisResult(id)
    set({ result })
  },

  reset: () => {
    set({
      currentId: null,
      status: null,
      progress: 0,
      message: '',
      result: null,
      isUploading: false,
      uploadProgress: 0,
    })
  },
}))
