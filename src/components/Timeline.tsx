import { useState, useRef, useEffect } from 'react'
import { CATEGORY_CONFIG, IMPORTANCE_CONFIG } from '@/types'
import type { TimelineEvent, EventCategory, Importance } from '@/types'

interface TimelineProps {
  events: TimelineEvent[]
  currentTimestamp: number
  onEventClick: (timestamp: number) => void
}

const CATEGORY_COLORS: Record<EventCategory, string> = {
  key_moment: 'bg-red-500',
  narration: 'bg-blue-500',
  scene_change: 'bg-amber-500',
  data_display: 'bg-emerald-500',
  interaction: 'bg-purple-500',
}

export default function Timeline({ events, currentTimestamp, onEventClick }: TimelineProps) {
  const [activeCategories, setActiveCategories] = useState<Set<EventCategory>>(
    new Set(['key_moment', 'narration', 'scene_change', 'data_display', 'interaction'])
  )
  const [activeImportance, setActiveImportance] = useState<Set<Importance>>(
    new Set(['high', 'medium', 'low'])
  )
  const [hoveredEvent, setHoveredEvent] = useState<number | null>(null)
  const timelineRef = useRef<HTMLDivElement>(null)

  const filteredEvents = events.filter(
    e => activeCategories.has(e.category) && activeImportance.has(e.importance)
  )

  const keyFrameEvents = filteredEvents.filter(e => e.is_key_frame)

  const activeEventIndex = filteredEvents.reduce((closest, event, idx) => {
    if (event.timestamp <= currentTimestamp) return idx
    return closest
  }, -1)

  useEffect(() => {
    if (activeEventIndex >= 0 && timelineRef.current) {
      const nodes = timelineRef.current.querySelectorAll('[data-event-index]')
      const activeNode = nodes[activeEventIndex] as HTMLElement
      if (activeNode) {
        activeNode.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }
  }, [activeEventIndex])

  const toggleCategory = (cat: EventCategory) => {
    setActiveCategories(prev => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat)
      else next.add(cat)
      return next
    })
  }

  const toggleImportance = (imp: Importance) => {
    setActiveImportance(prev => {
      const next = new Set(prev)
      if (next.has(imp)) next.delete(imp)
      else next.add(imp)
      return next
    })
  }

  const formatTimestamp = (sec: number): string => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  const getNextKeyFrameTimestamp = (currentEvent: TimelineEvent): number | null => {
    const idx = keyFrameEvents.findIndex(e => e.id === currentEvent.id)
    if (idx === -1 || idx === keyFrameEvents.length - 1) return null
    return keyFrameEvents[idx + 1].timestamp
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-4 py-3">
        <h3 className="mb-2 text-sm font-semibold text-slate-700">事件分类</h3>
        <div className="flex flex-wrap gap-1.5">
          {(Object.entries(CATEGORY_CONFIG) as [EventCategory, typeof CATEGORY_CONFIG[EventCategory]][]).map(
            ([key, cfg]) => (
              <button
                key={key}
                onClick={() => toggleCategory(key)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-all ${
                  activeCategories.has(key)
                    ? `${cfg.bgColor} ${cfg.color}`
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                {cfg.label}
              </button>
            )
          )}
        </div>
        <h3 className="mb-2 mt-3 text-sm font-semibold text-slate-700">重要程度</h3>
        <div className="flex gap-1.5">
          {(Object.entries(IMPORTANCE_CONFIG) as [Importance, typeof IMPORTANCE_CONFIG[Importance]][]).map(
            ([key, cfg]) => (
              <button
                key={key}
                onClick={() => toggleImportance(key)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-all ${
                  activeImportance.has(key)
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                {cfg.label}
              </button>
            )
          )}
        </div>
      </div>

      <div ref={timelineRef} className="flex-1 overflow-y-auto px-4 py-3">
        {filteredEvents.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">暂无匹配的事件</p>
        ) : (
          <div className="relative">
            <div className="absolute left-[7px] top-0 bottom-0 w-0.5 bg-slate-200" />
            {filteredEvents.map((event, idx) => {
              const isActive = idx === activeEventIndex
              const isHovered = hoveredEvent === event.id
              const catConfig = CATEGORY_CONFIG[event.category]
              const impConfig = IMPORTANCE_CONFIG[event.importance]

              const segmentEnd = event.is_key_frame ? getNextKeyFrameTimestamp(event) : null
              const segmentLabel = segmentEnd !== null
                ? `${formatTimestamp(event.timestamp)}~${formatTimestamp(segmentEnd)}`
                : null

              return (
                <div
                  key={event.id}
                  data-event-index={idx}
                  className={`relative ml-5 cursor-pointer rounded-lg transition-all ${
                    event.is_key_frame
                      ? 'mb-3 p-3'
                      : 'mb-1.5 p-2'
                  } ${
                    isActive
                      ? event.is_key_frame
                        ? 'bg-indigo-50 ring-1 ring-indigo-200'
                        : 'bg-slate-50'
                      : 'hover:bg-slate-50'
                  }`}
                  onClick={() => onEventClick(event.timestamp)}
                  onMouseEnter={() => setHoveredEvent(event.id)}
                  onMouseLeave={() => setHoveredEvent(null)}
                >
                  <div
                    className={`absolute left-[-21px] ${event.is_key_frame ? 'top-4' : 'top-2.5'} ${impConfig.dotSize} rounded-full border-2 border-white ${
                      CATEGORY_COLORS[event.category]
                    } ${isActive ? 'ring-2 ring-indigo-300' : ''}`}
                  />

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-400">
                          {formatTimestamp(event.timestamp)}
                        </span>
                        {event.is_key_frame === true && (
                          <span className="inline-block rounded bg-indigo-500 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            关键帧
                          </span>
                        )}
                        <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${catConfig.bgColor} ${catConfig.color}`}>
                          {catConfig.label}
                        </span>
                      </div>
                      <p className={`mt-0.5 text-sm ${impConfig.fontWeight} ${event.is_key_frame ? 'text-slate-800' : 'text-slate-500'}`}>
                        {event.title}
                      </p>
                    </div>
                  </div>

                  {(isHovered || isActive) && (
                    <>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {event.event_description}
                      </p>
                      {event.is_key_frame === true && event.segment_note && (
                        <div className="mt-1.5 rounded border-l-2 border-indigo-300 bg-indigo-50/50 px-2 py-1">
                          {segmentLabel && (
                            <span className="mr-1 text-[10px] font-mono font-medium text-indigo-400">
                              {segmentLabel}
                            </span>
                          )}
                          <p className="text-[11px] leading-relaxed text-indigo-600">
                            {event.segment_note}
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {isHovered && event.frameUrl && (
                    <div className="mt-2 overflow-hidden rounded-md border border-slate-200">
                      <img
                        src={event.frameUrl}
                        alt={`Frame at ${formatTimestamp(event.timestamp)}`}
                        className="w-full"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
