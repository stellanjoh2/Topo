import type { RawContour } from '../types'

export function smoothPolyline(line: RawContour, iterations: number): RawContour {
  const steps = Math.max(0, Math.round(iterations))
  const n = line.xs.length
  if (steps === 0 || n < 3) return line
  let xs = line.xs
  let ys = line.ys
  for (let k = 0; k < steps; k++) {
    const nx = new Float32Array(n)
    const ny = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      if (!line.closed && (i === 0 || i === n - 1)) {
        nx[i] = xs[i]
        ny[i] = ys[i]
        continue
      }
      const prev = (i + n - 1) % n
      const next = (i + 1) % n
      nx[i] = xs[i] * 0.5 + (xs[prev] + xs[next]) * 0.25
      ny[i] = ys[i] * 0.5 + (ys[prev] + ys[next]) * 0.25
    }
    xs = nx
    ys = ny
  }
  return { xs, ys, closed: line.closed }
}

/**
 * Ramer–Douglas–Peucker. Used for export so SVG stays editable without
 * changing the preview, where point popping would shimmer in motion.
 */
export function simplifyPolyline(line: RawContour, epsilon: number): RawContour {
  const n = line.xs.length
  if (n < 3 || epsilon <= 0) return line
  const closed = line.closed
  const count = closed ? n + 1 : n
  const xs = new Float32Array(count)
  const ys = new Float32Array(count)
  xs.set(line.xs)
  ys.set(line.ys)
  if (closed) {
    xs[n] = line.xs[0]
    ys[n] = line.ys[0]
  }
  const kept: number[] = [0]
  rdp(xs, ys, 0, count - 1, epsilon * epsilon, kept)
  if (closed && kept[kept.length - 1] === count - 1) kept.pop()
  if ((closed && kept.length < 3) || (!closed && kept.length < 2)) return line
  const ox = new Float32Array(kept.length)
  const oy = new Float32Array(kept.length)
  for (let i = 0; i < kept.length; i++) {
    ox[i] = xs[kept[i]]
    oy[i] = ys[kept[i]]
  }
  return { xs: ox, ys: oy, closed }
}

function rdp(
  xs: Float32Array,
  ys: Float32Array,
  first: number,
  last: number,
  eps2: number,
  out: number[],
): void {
  if (last <= first + 1) {
    out.push(last)
    return
  }
  const x1 = xs[first]
  const y1 = ys[first]
  const dx = xs[last] - x1
  const dy = ys[last] - y1
  const len2 = dx * dx + dy * dy
  let maxD = 0
  let idx = -1
  for (let i = first + 1; i < last; i++) {
    let d: number
    if (len2 === 0) {
      const ex = xs[i] - x1
      const ey = ys[i] - y1
      d = ex * ex + ey * ey
    } else {
      const t = ((xs[i] - x1) * dx + (ys[i] - y1) * dy) / len2
      const px = x1 + t * dx
      const py = y1 + t * dy
      const ex = xs[i] - px
      const ey = ys[i] - py
      d = ex * ex + ey * ey
    }
    if (d > maxD) {
      maxD = d
      idx = i
    }
  }
  if (maxD > eps2 && idx > first) {
    rdp(xs, ys, first, idx, eps2, out)
    rdp(xs, ys, idx, last, eps2, out)
    return
  }
  out.push(last)
}
