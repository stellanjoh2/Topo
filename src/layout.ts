export const STAGE = '#0b0b0b'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Placement {
  scale: number
  ox: number
  oy: number
}

export function cssPx(name: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name))
  return Number.isFinite(value) ? value : fallback
}

export function contentRect(width: number, height: number): Rect {
  const toolbar = cssPx('--toolbar', 48)
  const timeline = cssPx('--timeline', 64)
  const inspector = cssPx('--inspector', 300)
  const pad = cssPx('--pad', 28)
  return {
    x: pad,
    y: toolbar + pad,
    w: Math.max(40, width - inspector - pad * 2),
    h: Math.max(40, height - toolbar - timeline - pad * 2),
  }
}

export function fullRect(width: number, height: number): Rect {
  return { x: 0, y: 0, w: width, h: height }
}

export function placement(
  rect: Rect,
  artW: number,
  artH: number,
  zoom: number,
  panX: number,
  panY: number,
): Placement {
  const fit = Math.min(rect.w / artW, rect.h / artH)
  const scale = fit * zoom
  return {
    scale,
    ox: rect.x + rect.w / 2 + panX - (artW * scale) / 2,
    oy: rect.y + rect.h / 2 + panY - (artH * scale) / 2,
  }
}

export function lerpRect(a: Rect, b: Rect, t: number): Rect {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    w: a.w + (b.w - a.w) * t,
    h: a.h + (b.h - a.h) * t,
  }
}

export function easeOutCubic(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t
  return 1 - (1 - x) ** 3
}
