import type { Polyline, RawContour } from '../types'
import { smoothPolyline } from './polish'

interface Scratch {
  cols: number
  rows: number
  edgeCount: number
  hCount: number
  n1: Int32Array
  n2: Int32Array
  seen: Uint8Array
  active: Uint8Array
  px: Float32Array
  py: Float32Array
  chain: Int32Array
}

let scratch: Scratch | null = null

function getScratch(cols: number, rows: number): Scratch {
  const hCount = rows * (cols - 1)
  const edgeCount = hCount + (rows - 1) * cols
  if (scratch && scratch.cols === cols && scratch.rows === rows) return scratch
  scratch = {
    cols,
    rows,
    edgeCount,
    hCount,
    n1: new Int32Array(edgeCount),
    n2: new Int32Array(edgeCount),
    seen: new Uint8Array(edgeCount),
    active: new Uint8Array(edgeCount),
    px: new Float32Array(edgeCount),
    py: new Float32Array(edgeCount),
    chain: new Int32Array(edgeCount),
  }
  return scratch
}

function hid(x: number, y: number, cols: number): number {
  return y * (cols - 1) + x
}

function vid(x: number, y: number, cols: number, hCount: number): number {
  return hCount + y * cols + x
}

/**
 * Iso-contours of a scalar grid. Node (x, y) is field[y * cols + x].
 * Returns open paths where a contour meets the border, and closed loops inside.
 */
export function extractContours(
  field: Float32Array,
  cols: number,
  rows: number,
  threshold: number,
): RawContour[] {
  if (cols < 2 || rows < 2) return []
  const s = getScratch(cols, rows)
  s.n1.fill(-1)
  s.n2.fill(-1)
  s.seen.fill(0)
  s.active.fill(0)
  const { n1, n2, px, py, hCount } = s

  const link = (a: number, b: number) => {
    if (n1[a] < 0) n1[a] = b
    else n2[a] = b
    if (n1[b] < 0) n1[b] = a
    else n2[b] = a
    s.active[a] = 1
    s.active[b] = 1
  }

  const setH = (id: number, x: number, y: number, va: number, vb: number) => {
    const d = vb - va
    let f = d === 0 ? 0.5 : (threshold - va) / d
    if (f < 0) f = 0
    else if (f > 1) f = 1
    px[id] = x + f
    py[id] = y
  }

  const setV = (id: number, x: number, y: number, va: number, vb: number) => {
    const d = vb - va
    let f = d === 0 ? 0.5 : (threshold - va) / d
    if (f < 0) f = 0
    else if (f > 1) f = 1
    px[id] = x
    py[id] = y + f
  }

  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < cols - 1; x++) {
      const i = y * cols + x
      const v0 = field[i]
      const v1 = field[i + 1]
      const v2 = field[i + cols + 1]
      const v3 = field[i + cols]
      let c = 0
      if (v0 >= threshold) c |= 1
      if (v1 >= threshold) c |= 2
      if (v2 >= threshold) c |= 4
      if (v3 >= threshold) c |= 8
      if (c === 0 || c === 15) continue

      const n = hid(x, y, cols)
      const e = vid(x + 1, y, cols, hCount)
      const south = hid(x, y + 1, cols)
      const w = vid(x, y, cols, hCount)

      switch (c) {
        case 1:
          setV(w, x, y, v0, v3)
          setH(n, x, y, v0, v1)
          link(w, n)
          break
        case 2:
          setH(n, x, y, v0, v1)
          setV(e, x + 1, y, v1, v2)
          link(n, e)
          break
        case 3:
          setV(w, x, y, v0, v3)
          setV(e, x + 1, y, v1, v2)
          link(w, e)
          break
        case 4:
          setV(e, x + 1, y, v1, v2)
          setH(south, x, y + 1, v3, v2)
          link(e, south)
          break
        case 5: {
          // TL and BR are inside. Connect through the center when it is inside
          // so the two regions stay on the correct sides of the saddle.
          setH(n, x, y, v0, v1)
          setV(e, x + 1, y, v1, v2)
          setH(south, x, y + 1, v3, v2)
          setV(w, x, y, v0, v3)
          const avg = (v0 + v1 + v2 + v3) * 0.25
          if (avg >= threshold) {
            link(n, e)
            link(south, w)
          } else {
            link(w, n)
            link(e, south)
          }
          break
        }
        case 6:
          setH(n, x, y, v0, v1)
          setH(south, x, y + 1, v3, v2)
          link(n, south)
          break
        case 7:
          setV(w, x, y, v0, v3)
          setH(south, x, y + 1, v3, v2)
          link(w, south)
          break
        case 8:
          setH(south, x, y + 1, v3, v2)
          setV(w, x, y, v0, v3)
          link(south, w)
          break
        case 9:
          setH(n, x, y, v0, v1)
          setH(south, x, y + 1, v3, v2)
          link(n, south)
          break
        case 10: {
          setH(n, x, y, v0, v1)
          setV(e, x + 1, y, v1, v2)
          setH(south, x, y + 1, v3, v2)
          setV(w, x, y, v0, v3)
          const avg = (v0 + v1 + v2 + v3) * 0.25
          if (avg >= threshold) {
            link(w, n)
            link(e, south)
          } else {
            link(n, e)
            link(south, w)
          }
          break
        }
        case 11:
          setV(e, x + 1, y, v1, v2)
          setH(south, x, y + 1, v3, v2)
          link(e, south)
          break
        case 12:
          setV(w, x, y, v0, v3)
          setV(e, x + 1, y, v1, v2)
          link(w, e)
          break
        case 13:
          setH(n, x, y, v0, v1)
          setV(e, x + 1, y, v1, v2)
          link(n, e)
          break
        case 14:
          setV(w, x, y, v0, v3)
          setH(n, x, y, v0, v1)
          link(w, n)
          break
        default:
          break
      }
    }
  }

  const lines: RawContour[] = []
  const trace = (start: number): RawContour | null => {
    const chain = s.chain
    let count = 0
    chain[count++] = start
    s.seen[start] = 1
    let prev = -1
    let cur = start
    let closed = false
    for (let guard = 0; guard < s.edgeCount; guard++) {
      const a = n1[cur]
      const b = n2[cur]
      const next = a !== prev ? a : b
      if (next < 0) break
      if (next === start) {
        closed = true
        break
      }
      if (s.seen[next]) break
      s.seen[next] = 1
      chain[count++] = next
      prev = cur
      cur = next
    }
    if (count < 2) return null
    const xs = new Float32Array(count)
    const ys = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const edge = chain[i]
      xs[i] = px[edge]
      ys[i] = py[edge]
    }
    return { xs, ys, closed }
  }

  for (let i = 0; i < s.edgeCount; i++) {
    if (!s.active[i] || s.seen[i] || s.n2[i] !== -1) continue
    const line = trace(i)
    if (line) lines.push(line)
  }
  for (let i = 0; i < s.edgeCount; i++) {
    if (!s.active[i] || s.seen[i]) continue
    const line = trace(i)
    if (line) {
      line.closed = true
      lines.push(line)
    }
  }
  return lines
}

function edgeFade(t: number): number {
  const edge = 0.1
  const fade = (u: number) => {
    const x = u < 0 ? 0 : u > 1 ? 1 : u
    return x * x * (3 - 2 * x)
  }
  if (t < edge) return fade(t / edge)
  if (t > 1 - edge) return fade((1 - t) / edge)
  return 1
}

function polygonArea(xs: Float32Array, ys: Float32Array): number {
  let a = 0
  for (let i = 0, n = xs.length; i < n; i++) {
    const j = (i + 1) % n
    a += xs[i] * ys[j] - xs[j] * ys[i]
  }
  return Math.abs(a) * 0.5
}

function polylineLength(xs: Float32Array, ys: Float32Array): number {
  let len = 0
  for (let i = 1; i < xs.length; i++) {
    const dx = xs[i] - xs[i - 1]
    const dy = ys[i] - ys[i - 1]
    len += Math.hypot(dx, dy)
  }
  return len
}

export function buildContours(
  field: Float32Array,
  cols: number,
  rows: number,
  density: number,
  phase: number,
  smoothness: number,
): Polyline[] {
  const levels = Math.max(1, Math.round(density))
  const steps = Math.max(0, Math.round(smoothness))
  const minArea = cols * rows * 0.00012
  const minLen = Math.max(cols, rows) * 0.015
  const lines: Polyline[] = []
  for (let i = 0; i < levels; i++) {
    let t = (i + 0.5) / levels + phase
    t -= Math.floor(t)
    const alpha = edgeFade(t)
    if (alpha < 0.02) continue
    const extracted = extractContours(field, cols, rows, t)
    for (const raw of extracted) {
      const line = steps > 0 ? smoothPolyline(raw, steps) : raw
      if (line.xs.length < 2) continue
      if (line.closed) {
        if (polygonArea(line.xs, line.ys) < minArea) continue
      } else if (polylineLength(line.xs, line.ys) < minLen) {
        continue
      }
      lines.push({ xs: line.xs, ys: line.ys, closed: line.closed, threshold: t, alpha })
    }
  }
  lines.sort((a, b) => a.threshold - b.threshold)
  return lines
}
