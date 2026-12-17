export const PREVIEW_RESOLUTION = 168
export const EXPORT_RESOLUTION = 520

export function resampleSource(
  source: HTMLCanvasElement,
  resolution: number,
): { raw: Float32Array; cols: number; rows: number } {
  const aspect = source.width / source.height
  let cols: number
  let rows: number
  if (aspect >= 1) {
    cols = resolution
    rows = Math.max(2, Math.round(resolution / aspect))
  } else {
    rows = resolution
    cols = Math.max(2, Math.round(resolution * aspect))
  }
  const canvas = document.createElement('canvas')
  canvas.width = cols
  canvas.height = rows
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Could not read the image')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, cols, rows)
  const data = ctx.getImageData(0, 0, cols, rows).data
  const raw = new Float32Array(cols * rows)
  for (let i = 0, p = 0; i < raw.length; i++, p += 4) {
    raw[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255
  }
  return { raw, cols, rows }
}

export function loadImageFile(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const w = img.naturalWidth
      const h = img.naturalHeight
      if (!w || !h) {
        reject(new Error('That image has no pixels'))
        return
      }
      const scale = Math.min(1, 2048 / Math.max(w, h))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(2, Math.round(w * scale))
      canvas.height = Math.max(2, Math.round(h * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Could not read the image'))
        return
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image'))
    }
    img.src = url
  })
}

export function isImageFile(file: File): boolean {
  if (/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return true
  return /\.(png|jpe?g|webp|svg)$/i.test(file.name)
}

function hash(ix: number, iy: number): number {
  let n = ix * 374761393 + iy * 668265263
  n = (n ^ (n >> 13)) * 1274126177
  return ((n ^ (n >> 16)) >>> 0) / 4294967295
}

function noise(x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash(x0, y0)
  const b = hash(x0 + 1, y0)
  const c = hash(x0, y0 + 1)
  const d = hash(x0 + 1, y0 + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function ramp(stops: Array<[number, number, number]>, t: number): [number, number, number] {
  const x = Math.min(stops.length - 1, Math.max(0, t)) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  const f = x - i
  const a = stops[i]
  const b = stops[i + 1]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

function fbm(x: number, y: number): number {
  let v = 0
  let a = 0.5
  let f = 1
  for (let i = 0; i < 5; i++) {
    v += a * noise(x * f, y * f)
    f *= 2.03
    a *= 0.5
  }
  return v
}

export function createSampleCanvas(): HTMLCanvasElement {
  const size = 480
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const vals = new Float32Array(size * size)
  let min = Infinity
  let max = -Infinity
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1)
      const warpX = fbm(u * 2.2 + 4.1, v * 2.2 + 1.3)
      const warpY = fbm(u * 2.2 + 8.4, v * 2.2 + 2.7)
      let h = fbm(u * 3.2 + warpX * 1.35, v * 3.2 + warpY * 1.35)
      const dx = u - 0.46
      const dy = v - 0.58
      h += Math.exp(-(dx * dx * 5.2 + dy * dy * 7.2)) * 0.45
      const rx = u - 0.7
      const ry = v - 0.32
      h += Math.exp(-(rx * rx * 18 + ry * ry * 14)) * 0.18
      const edge = Math.min(u, v, 1 - u, 1 - v)
      h *= Math.min(1, edge * 6.5)
      vals[y * size + x] = h
      if (h < min) min = h
      if (h > max) max = h
    }
  }
  const span = max - min || 1
  const warm: Array<[number, number, number]> = [
    [18, 32, 44],
    [28, 112, 108],
    [196, 92, 62],
    [214, 168, 78],
    [244, 236, 220],
  ]
  const cool: Array<[number, number, number]> = [
    [16, 20, 42],
    [42, 68, 148],
    [78, 112, 176],
    [168, 188, 214],
    [232, 238, 244],
  ]
  const image = ctx.createImageData(size, size)
  const data = image.data
  for (let i = 0; i < vals.length; i++) {
    const x = i % size
    const y = (i / size) | 0
    const t = (vals[i] - min) / span
    const blend = fbm(x / size * 1.25 + 6.2, y / size * 1.25 + 2.4)
    const a = ramp(warm, t)
    const b = ramp(cool, t)
    const o = i * 4
    data[o] = Math.round(a[0] + (b[0] - a[0]) * blend)
    data[o + 1] = Math.round(a[1] + (b[1] - a[1]) * blend)
    data[o + 2] = Math.round(a[2] + (b[2] - a[2]) * blend)
    data[o + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}
