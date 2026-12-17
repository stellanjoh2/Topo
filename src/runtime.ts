type Listener = () => void

export const runtime = {
  time: 0,
  scrubbing: false,
  zoom: 1,
  panX: 0,
  panY: 0,
}

const listeners = new Set<Listener>()

export function subscribeClock(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setClockTime(time: number): void {
  runtime.time = time
  for (const listener of listeners) listener()
}

export function phaseOf(time: number, duration: number, signedSpeed: number): number {
  if (!(duration > 0) || !Number.isFinite(signedSpeed)) return 0
  const n = (time / duration) * signedSpeed
  return n - Math.floor(n)
}

export function resetView(): void {
  runtime.zoom = 1
  runtime.panX = 0
  runtime.panY = 0
}

export function formatTime(time: number): string {
  const safe = Math.max(0, time)
  const minutes = Math.floor(safe / 60)
  const seconds = safe - minutes * 60
  const whole = Math.floor(seconds)
  const frac = Math.floor((seconds - whole) * 10)
  return `${minutes}:${String(whole).padStart(2, '0')}.${frac}`
}
