import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'
import path from 'path'
import { config } from '../config.js'
import type { LLMResponse, Frame, EventCategory, Importance } from '../types.js'

const VALID_CATEGORIES: EventCategory[] = ['key_moment', 'narration', 'scene_change', 'data_display', 'interaction']
const VALID_IMPORTANCE: Importance[] = ['high', 'medium', 'low']

const SYSTEM_PROMPT = `你是一位专业的视频内容分析师。你将收到一系列视频帧及其时间戳（大约每2秒一帧）。你的任务是：

1. 区分关键帧和普通帧：
   - 普通帧：画面延续性强，没有重大变化，只需正常描述
   - 关键帧：出现场景切换、人物切换、重大动作、情绪转折、画面风格突变等整体变动或切换较大的情况

2. 为每一帧生成一个时间轴事件：
   - timestamp: 事件发生的时间点（秒），使用该帧的时间戳
   - title: 简短标题（10-20个字）
   - description: 详细描述画面中可见的内容和正在发生的事情（50-150个字）
   - is_key_frame: 是否为关键帧，true或false
   - segment_note: 仅关键帧需要填写。总结从当前关键帧到下一个关键帧之间的内容（50-100个字）。例如当前关键帧是0:01，下一个关键帧是0:13，则总结0:01~0:13这段时间内发生的变化和叙事推进。需要：
     * 概括这段时间内发生的变化和过渡
     * 分析画面间的联系和逻辑关系
     * 指出隐含的趋势、情绪变化或叙事推进
     * 最后一个关键帧的segment_note总结该帧在整个视频中的意义
     * 普通帧的segment_note留空字符串""
   - category: 必须是以下之一 [key_moment, narration, scene_change, data_display, interaction]
     - key_moment: 重要的转折点或高潮时刻
     - scene_change: 重要的场景或画面变化
     - narration: 讲解、介绍或评论内容
     - data_display: 图表、数据或文字信息展示
     - interaction: 问答、演示或互动内容
   - importance: 必须是以下之一 [high, medium, low]
     - high: 关键帧，不能错过的核心事件
     - medium: 相对重要的内容
     - low: 普通帧，供快速浏览的补充内容

3. 生成整体总结：
   - overview: 视频的整体概述（200-400个字），需要分析视频的主题、叙事结构和核心信息
   - keyFindings: 3-5个关键发现的列表
   - duration: 视频总时长
   - eventCount: 识别到的事件总数

4. 规则：
   - 每一帧生成一个事件（大约每2秒一个）
   - 关键帧的importance应为high，普通帧为medium或low
   - 关键帧必须填写segment_note，普通帧segment_note为空字符串""
   - 严格以JSON格式返回
   - category和importance必须使用预定义的值
   - 所有文本内容必须使用中文
   - 不要只复述画面内容，要深入分析画面间的联系、变化趋势和叙事逻辑

请按以下JSON格式返回：
{
  "timeline": [
    {
      "timestamp": 2.0,
      "title": "事件标题",
      "description": "事件描述",
      "is_key_frame": false,
      "segment_note": "",
      "category": "narration",
      "importance": "low"
    },
    {
      "timestamp": 13.0,
      "title": "场景切换标题",
      "description": "关键帧描述",
      "is_key_frame": true,
      "segment_note": "0:13~0:25这段时间内，画面从室内转至室外，人物情绪由低落转为振奋...",
      "category": "scene_change",
      "importance": "high"
    }
  ],
  "summary": {
    "overview": "整体概述",
    "keyFindings": ["发现1", "发现2"],
    "duration": "5:30",
    "eventCount": 8
  }
}`

const BATCH_SYSTEM_PROMPT = `你是一位专业的视频内容分析师。你将收到一段较长视频中的一批帧。这是第 {batchIndex} 批（共 {totalBatches} 批），覆盖了这段 {totalDuration} 秒视频中从 {startTime} 到 {endTime} 的时间范围。

前文摘要：{previousContext}

为这批中的每一帧生成一个时间轴事件。区分关键帧和普通帧：
- 普通帧：画面延续性强，没有重大变化，只需正常描述
- 关键帧：场景切换、人物切换、重大动作、情绪转折等整体变动较大的帧

规则：
- 每一帧生成一个事件（大约每2秒一个）
- 每个事件包含：timestamp、title、description、is_key_frame、segment_note、category、importance
- is_key_frame: 关键帧为true，普通帧为false
- segment_note: 仅关键帧填写，总结从当前关键帧到下一个关键帧之间的内容（50-100个字），普通帧留空字符串""
- 关键帧的importance应为high，普通帧为medium或low
- 严格以JSON格式返回
- 所有文本内容必须使用中文
- 不要只复述画面内容，要深入分析画面间的联系、变化趋势和叙事逻辑

请按以下JSON格式返回：
{
  "timeline": [
    {
      "timestamp": 2.0,
      "title": "事件标题",
      "description": "事件描述",
      "is_key_frame": false,
      "segment_note": "",
      "category": "narration",
      "importance": "low"
    },
    {
      "timestamp": 13.0,
      "title": "场景切换标题",
      "description": "关键帧描述",
      "is_key_frame": true,
      "segment_note": "0:13~0:25这段时间内，画面从室内转至室外...",
      "category": "scene_change",
      "importance": "high"
    }
  ],
  "segmentSummary": "这段视频的详细摘要（2-3句话描述这部分视频的内容和叙事发展）"
}`

function extractJSON(text: string): string | null {
  if (!text || text.trim().length === 0) return null

  const cleaned = text
    .replace(/^```(?:json)?\s*\n?/gm, '')
    .replace(/\n?\s*```$/gm, '')
    .trim()

  const braceMatch = cleaned.match(/\{[\s\S]*\}/)
  if (braceMatch) return braceMatch[0]

  return null
}

function encodeImageToBase64(imagePath: string): string {
  const buffer = fs.readFileSync(imagePath)
  return buffer.toString('base64')
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function validateAndNormalizeResponse(response: LLMResponse, videoDuration: number): LLMResponse {
  const validTimeline = (response.timeline || [])
    .filter(event => {
      if (event.timestamp < 0 || event.timestamp > videoDuration + 5) return false
      if (!VALID_CATEGORIES.includes(event.category as EventCategory)) {
        event.category = 'narration'
      }
      if (!VALID_IMPORTANCE.includes(event.importance as Importance)) {
        event.importance = 'medium'
      }
      if (!event.title) event.title = 'Untitled Event'
      if (!event.description) event.description = event.title
      return true
    })
    .sort((a, b) => a.timestamp - b.timestamp)

  const seen = new Set<number>()
  const deduplicated = validTimeline.filter(event => {
    const bucket = Math.floor(event.timestamp / 2)
    if (seen.has(bucket)) return false
    seen.add(bucket)
    return true
  })

  return {
    timeline: deduplicated,
    summary: response.summary || {
      overview: '',
      keyFindings: [],
      duration: formatDuration(videoDuration),
      eventCount: deduplicated.length,
    },
    segmentSummary: response.segmentSummary,
  }
}

async function callOpenAICompatible(frames: Frame[], duration: number, systemPrompt: string): Promise<LLMResponse> {
  const client = new OpenAI({
    apiKey: config.llm.apiKey,
    baseURL: config.llm.baseUrl,
  })

  const contentParts: OpenAI.ChatCompletionContentPart[] = [
    { type: 'text', text: systemPrompt },
    { type: 'text', text: `\n视频时长：${formatDuration(duration)}（${duration}秒）\n\n以下是视频帧：\n` },
  ]

  for (const frame of frames) {
    const base64 = encodeImageToBase64(frame.image_path)
    contentParts.push({
      type: 'text',
      text: `[时间戳：${formatDuration(frame.timestamp)}（${frame.timestamp}秒）]`,
    })
    contentParts.push({
      type: 'image_url',
      image_url: { url: `data:image/jpeg;base64,${base64}` },
    })
  }

  console.log(`[LLM] Calling ${config.llm.model} with ${frames.length} frames, max_tokens=${config.llm.maxTokens}`)

  const response = await client.chat.completions.create({
    model: config.llm.model,
    messages: [{ role: 'user', content: contentParts }],
    max_tokens: config.llm.maxTokens,
    temperature: 0.3,
  }, { timeout: config.llm.timeout })

  const content = response.choices[0]?.message?.content || ''
  const reasoning = (response.choices[0]?.message as any)?.reasoning_content || ''
  const usage = response.usage

  console.log(`[LLM] Response: content_length=${content.length}, reasoning_length=${reasoning.length}, usage=${JSON.stringify(usage)}`)

  if (content.length > 0) {
    console.log(`[LLM] Content preview: ${content.substring(0, 300)}`)
  }

  if (content.length === 0 && reasoning.length > 0) {
    console.log(`[LLM] WARNING: Model used all tokens for reasoning, no content output. Reasoning preview: ${reasoning.substring(0, 200)}`)
    throw new Error('LLM 推理耗尽了所有 token 预算，没有生成输出内容。请尝试增大 LLM_TIMEOUT 或减少 MAX_FRAMES，或换用非推理模型。')
  }

  const jsonStr = extractJSON(content)
  if (!jsonStr) {
    console.log(`[LLM] ERROR: Could not extract JSON from content: ${content.substring(0, 500)}`)
    throw new Error('Failed to parse LLM response as JSON')
  }

  const parsed = JSON.parse(jsonStr) as LLMResponse
  return validateAndNormalizeResponse(parsed, duration)
}

async function callAnthropic(frames: Frame[], duration: number, systemPrompt: string): Promise<LLMResponse> {
  const client = new Anthropic({ apiKey: config.llm.apiKey })

  const contentParts: Anthropic.ContentBlockParam[] = []

  contentParts.push({
    type: 'text',
    text: systemPrompt,
  })
  contentParts.push({
    type: 'text',
    text: `\n视频时长：${formatDuration(duration)}（${duration}秒）\n\n以下是视频帧：\n`,
  })

  for (const frame of frames) {
    const base64 = encodeImageToBase64(frame.image_path)
    contentParts.push({
      type: 'text',
      text: `[时间戳：${formatDuration(frame.timestamp)}（${frame.timestamp}秒）]`,
    })
    contentParts.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: 'image/jpeg',
        data: base64,
      },
    })
  }

  const response = await client.messages.create({
    model: config.llm.model,
    max_tokens: config.llm.maxTokens,
    messages: [{ role: 'user', content: contentParts }],
  })

  const textBlock = response.content.find(block => block.type === 'text')
  const content = textBlock && textBlock.type === 'text' ? textBlock.text : ''

  console.log(`[LLM] Anthropic response: content_length=${content.length}, usage=${JSON.stringify(response.usage)}`)

  const jsonStr = extractJSON(content)
  if (!jsonStr) {
    console.log(`[LLM] ERROR: Could not extract JSON from content: ${content.substring(0, 500)}`)
    throw new Error('Failed to parse LLM response as JSON')
  }

  const parsed = JSON.parse(jsonStr) as LLMResponse
  return validateAndNormalizeResponse(parsed, duration)
}

function callLLM(frames: Frame[], duration: number, systemPrompt?: string): Promise<LLMResponse> {
  const prompt = systemPrompt || SYSTEM_PROMPT
  if (config.llm.provider === 'anthropic') {
    return callAnthropic(frames, duration, prompt)
  }
  return callOpenAICompatible(frames, duration, prompt)
}

export async function analyzeWithLLM(
  frames: Frame[],
  duration: number,
  onProgress?: (batchIndex: number, totalBatches: number) => void
): Promise<LLMResponse> {
  const batchSize = config.llm.batchSize

  if (frames.length <= batchSize) {
    onProgress?.(1, 1)
    return callLLM(frames, duration)
  }

  const totalBatches = Math.ceil(frames.length / batchSize)
  const results: { timeline: LLMResponse['timeline']; segmentSummary: string }[] = []

  for (let i = 0; i < frames.length; i += batchSize) {
    const batchIndex = Math.floor(i / batchSize) + 1
    const batch = frames.slice(i, i + batchSize)
    const batchStartTime = batch[0].timestamp
    const batchEndTime = batch[batch.length - 1].timestamp

    const previousContext = results.length > 0
      ? results.map((r, idx) => `Batch ${idx + 1}: ${r.segmentSummary}`).join('; ')
      : 'This is the first batch, no previous context.'

    const batchPrompt = BATCH_SYSTEM_PROMPT
      .replace('{batchIndex}', String(batchIndex))
      .replace('{totalBatches}', String(totalBatches))
      .replace('{startTime}', formatDuration(batchStartTime))
      .replace('{endTime}', formatDuration(batchEndTime))
      .replace('{totalDuration}', formatDuration(duration))
      .replace('{previousContext}', previousContext)

    const batchResult = await callLLM(batch, duration, batchPrompt)

    const segmentSummary = batchResult.segmentSummary || `Segment ${batchIndex} covering ${formatDuration(batchStartTime)} to ${formatDuration(batchEndTime)}.`
    results.push({
      timeline: batchResult.timeline,
      segmentSummary,
    })

    onProgress?.(batchIndex, totalBatches)
  }

  const mergedTimeline = results.flatMap(r => r.timeline)

  const seen = new Set<number>()
  const deduplicated = mergedTimeline
    .sort((a, b) => {
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp
      const importanceOrder = { high: 0, medium: 1, low: 2 }
      return importanceOrder[a.importance as Importance] - importanceOrder[b.importance as Importance]
    })
    .filter(event => {
      const bucket = Math.floor(event.timestamp / 2)
      if (seen.has(bucket)) return false
      seen.add(bucket)
      return true
    })

  const segmentSummaries = results.map((r, idx) => r.segmentSummary)
  const overview = segmentSummaries.join(' ')

  return {
    timeline: deduplicated,
    summary: {
      overview,
      keyFindings: [],
      duration: formatDuration(duration),
      eventCount: deduplicated.length,
    },
  }
}
