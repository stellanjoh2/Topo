export interface Grade {
  brightness: number
  contrast: number
  gamma: number
  blur: number
  invert: boolean
}

const BLUR_REFERENCE = 160

export function processField(
  raw: Float32Array,
  cols: number,
  rows: number,
  grade: Grade,
): Float32Array {
  const radius = grade.blur * (Math.max(cols, rows) / BLUR_REFERENCE)
  const source = radius >= 0.5 ? boxBlur(raw, cols, rows, radius) : raw
  const out = new Float32Array(source.length)
  const { brightness, contrast, gamma, invert } = grade
  const useGamma = gamma !== 1
  for (let i = 0; i < out.length; i++) {
    let v = (source[i] - 0.5) * contrast + 0.5 + brightness
    if (v < 0) v = 0
    else if (v > 1) v = 1
    if (useGamma) v = v <= 0 ? 0 : Math.pow(v, gamma)
    if (invert) v = 1 - v
    out[i] = v
  }
  return out
}

function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const r = Math.max(1, Math.min(Math.round(radius), Math.max(w, h)))
  let current = src
  const ping = new Float32Array(src.length)
  const pong = new Float32Array(src.length)
  for (let pass = 0; pass < 3; pass++) {
    blurHorizontal(current, ping, w, h, r)
    blurVertical(ping, pong, w, h, r)
    current = pong
  }
  return current
}

function blurHorizontal(
  src: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  r: number,
): void {
  const scale = 1 / (r + r + 1)
  for (let y = 0; y < h; y++) {
    const row = y * w
    let sum = 0
    for (let k = -r; k <= r; k++) {
      const x = k < 0 ? 0 : k >= w ? w - 1 : k
      sum += src[row + x]
    }
    dst[row] = sum * scale
    for (let x = 1; x < w; x++) {
      const remove = x - r - 1 < 0 ? 0 : x - r - 1
      const add = x + r >= w ? w - 1 : x + r
      sum += src[row + add] - src[row + remove]
      dst[row + x] = sum * scale
    }
  }
}

function blurVertical(
  src: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  r: number,
): void {
  const scale = 1 / (r + r + 1)
  for (let x = 0; x < w; x++) {
    let sum = 0
    for (let k = -r; k <= r; k++) {
      const y = k < 0 ? 0 : k >= h ? h - 1 : k
      sum += src[y * w + x]
    }
    dst[x] = sum * scale
    for (let y = 1; y < h; y++) {
      const remove = y - r - 1 < 0 ? 0 : y - r - 1
      const add = y + r >= h ? h - 1 : y + r
      sum += src[add * w + x] - src[remove * w + x]
      dst[y * w + x] = sum * scale
    }
  }
}
