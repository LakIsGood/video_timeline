import type { AnalysisResult, HistoryResult } from '@/types'

const BASE_URL = '/api'

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${url}`, options)
  const data = await response.json()
  if (!data.success) {
    throw new Error(data.error || 'Request failed')
  }
  return data.data as T
}

export async function uploadVideo(file: File): Promise<{ id: number; status: string }> {
  const formData = new FormData()
  formData.append('video', file)
  return request('/videos/upload', {
    method: 'POST',
    body: formData,
  })
}

export async function getAnalysisStatus(id: number): Promise<{
  status: string
  progress: number
  message: string
}> {
  return request(`/videos/${id}/status`)
}

export async function getAnalysisResult(id: number): Promise<AnalysisResult> {
  return request(`/videos/${id}/result`)
}

export async function getAnalysisHistory(
  keyword?: string,
  status?: string,
  page = 1,
  pageSize = 10
): Promise<HistoryResult> {
  const params = new URLSearchParams()
  if (keyword) params.set('keyword', keyword)
  if (status) params.set('status', status)
  params.set('page', String(page))
  params.set('pageSize', String(pageSize))
  return request(`/videos/history?${params.toString()}`)
}

export async function deleteAnalysis(id: number): Promise<void> {
  return request(`/videos/${id}`, { method: 'DELETE' })
}

export async function reanalyzeVideo(id: number): Promise<{ id: number; status: string }> {
  return request(`/videos/${id}/reanalyze`, { method: 'POST' })
}

export function getVideoUrl(analysisId: number): string {
  return `${BASE_URL}/uploads/`
}

export function getFrameUrl(filename: string): string {
  return `${BASE_URL}/frames/${filename}`
}
