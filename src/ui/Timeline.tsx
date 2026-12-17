import { useEffect, useState } from 'react'
import { formatTime, runtime, setClockTime, subscribeClock } from '../runtime'
import { useStore } from '../store'

export function Timeline() {
  const presenting = useStore((state) => state.presenting)
  const playing = useStore((state) => state.playing)
  const togglePlaying = useStore((state) => state.togglePlaying)
  const duration = useStore((state) => state.params.duration)
  const setParam = useStore((state) => state.setParam)
  const [time, setTime] = useState(0)

  useEffect(() => subscribeClock(() => setTime(runtime.time)), [])

  const ratio = duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0

  return (
    <footer className="timeline chrome" inert={presenting ? true : undefined}>
      <button
        type="button"
        className={playing ? 'play is-on' : 'play'}
        aria-label={playing ? 'Pause' : 'Play'}
        title="Play or pause (Space)"
        onClick={togglePlaying}
      >
        {playing ? (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <rect x="1.6" y="1" width="2.1" height="8" fill="currentColor" />
            <rect x="6.3" y="1" width="2.1" height="8" fill="currentColor" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M2.2 1.1 L8.4 5 L2.2 8.9 Z" fill="currentColor" />
          </svg>
        )}
      </button>
      <span className="time">{formatTime(time)}</span>
      <input
        className="scrub"
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={ratio}
        aria-label="Timeline"
        onPointerDown={() => {
          runtime.scrubbing = true
          const up = () => {
            runtime.scrubbing = false
            window.removeEventListener('pointerup', up)
          }
          window.addEventListener('pointerup', up)
        }}
        onChange={(event) => setClockTime(Number(event.target.value) * duration)}
      />
      <label className="duration" title="Length of one seamless loop">
        <span>Loop</span>
        <input
          type="range"
          min={2}
          max={20}
          step={0.1}
          value={duration}
          aria-label="Loop duration"
          onChange={(event) => {
            const next = Number(event.target.value)
            setParam('duration', next)
            if (runtime.time > next) setClockTime(next)
          }}
        />
        <span className="time">{duration.toFixed(1)}s</span>
      </label>
    </footer>
  )
}
