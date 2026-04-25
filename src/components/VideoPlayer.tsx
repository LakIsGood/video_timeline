import { useRef, useEffect, useState } from 'react'
import { Play, Pause, Volume2, VolumeX, Maximize, SkipBack, SkipForward } from 'lucide-react'

interface VideoPlayerProps {
  src: string
  currentTime?: number
  onTimeUpdate?: (time: number) => void
}

export default function VideoPlayer({ src, currentTime, onTimeUpdate }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [currentTimeDisplay, setCurrentTimeDisplay] = useState('0:00')

  useEffect(() => {
    const video = videoRef.current
    if (!video || currentTime === undefined) return

    if (Math.abs(video.currentTime - currentTime) > 1) {
      video.currentTime = currentTime
    }
  }, [currentTime])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play()
      setIsPlaying(true)
    } else {
      video.pause()
      setIsPlaying(false)
    }
  }

  const handleTimeUpdate = () => {
    const video = videoRef.current
    if (!video) return
    const pct = (video.currentTime / video.duration) * 100
    setProgress(isNaN(pct) ? 0 : pct)
    setCurrentTimeDisplay(formatTime(video.currentTime))
    onTimeUpdate?.(video.currentTime)
  }

  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (video) setDuration(video.duration)
  }

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current
    if (!video) return
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = (e.clientX - rect.left) / rect.width
    video.currentTime = pct * video.duration
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setIsMuted(video.muted)
  }

  const handleFullscreen = () => {
    const video = videoRef.current
    if (!video) return
    if (video.requestFullscreen) video.requestFullscreen()
  }

  const skip = (seconds: number) => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds))
  }

  const formatTime = (sec: number): string => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  return (
    <div className="group relative overflow-hidden rounded-xl bg-black">
      <video
        ref={videoRef}
        src={src}
        className="aspect-video w-full cursor-pointer"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onClick={togglePlay}
      />

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8 opacity-0 transition-opacity group-hover:opacity-100">
        <div
          className="mb-2 h-1.5 cursor-pointer rounded-full bg-white/20"
          onClick={handleProgressClick}
        >
          <div
            className="h-full rounded-full bg-indigo-400 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => skip(-10)} className="rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white">
              <SkipBack className="h-4 w-4" />
            </button>
            <button onClick={togglePlay} className="rounded-full p-1.5 text-white hover:bg-white/10">
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </button>
            <button onClick={() => skip(10)} className="rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white">
              <SkipForward className="h-4 w-4" />
            </button>
            <button onClick={toggleMute} className="rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white">
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <span className="ml-2 text-xs text-white/70">
              {currentTimeDisplay} / {formatTime(duration)}
            </span>
          </div>
          <button onClick={handleFullscreen} className="rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white">
            <Maximize className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
