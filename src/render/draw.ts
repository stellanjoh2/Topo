import type { Params, Polyline, ViewMode } from '../types'
import { fieldMapper, type Mapper } from '../engine/map'

export function paintComposition(
  ctx: CanvasRenderingContext2D,
  mode: ViewMode,
  params: Params,
  lines: Polyline[],
  field: Float32Array | null,
  cols: number,
  rows: number,
  source: HTMLCanvasElement | null,
  artW: number,
  artH: number,
  fieldCanvas: HTMLCanvasElement | null,
): HTMLCanvasElement | null {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, artW, artH)
  ctx.clip()
  ctx.fillStyle = params.background
  ctx.fillRect(0, 0, artW, artH)

  if (cols < 2 || rows < 2) {
    ctx.restore()
    return fieldCanvas
  }

  const map = fieldMapper(cols, rows, artW, artH)
  if (mode === 'original' && source) {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, map.image.x, map.image.y, map.image.w, map.image.h)
    ctx.restore()
    return fieldCanvas
  }

  if (mode === 'heightfield' && field) {
    const plate = fieldPlate(field, cols, rows, fieldCanvas)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(plate, map.image.x, map.image.y, map.image.w, map.image.h)
    ctx.restore()
    return plate
  }

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = params.lineWidth
  ctx.imageSmoothingEnabled = true
  const pattern = params.colorMode === 'source' && source ? sourcePattern(ctx, source, map) : null
  ctx.strokeStyle = pattern ?? params.foreground
  for (const line of lines) {
    if (line.xs.length < 2) continue
    ctx.globalAlpha = line.alpha
    strokePath(ctx, line, map)
  }
  ctx.globalAlpha = 1
  ctx.restore()
  return fieldCanvas
}

function sourcePattern(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  map: Mapper,
): CanvasPattern | null {
  if (!source.width || !source.height) return null
  const pattern = ctx.createPattern(source, 'no-repeat')
  if (!pattern) return null
  const { x, y, w, h } = map.image
  pattern.setTransform(new DOMMatrix().translateSelf(x, y).scaleSelf(w / source.width, h / source.height))
  return pattern
}

function strokePath(ctx: CanvasRenderingContext2D, line: Polyline, map: Mapper): void {
  ctx.beginPath()
  ctx.moveTo(map.x(line.xs[0]), map.y(line.ys[0]))
  for (let i = 1; i < line.xs.length; i++) ctx.lineTo(map.x(line.xs[i]), map.y(line.ys[i]))
  if (line.closed) ctx.closePath()
  ctx.stroke()
}

function fieldPlate(
  field: Float32Array,
  cols: number,
  rows: number,
  existing: HTMLCanvasElement | null,
): HTMLCanvasElement {
  const canvas =
    existing && existing.width === cols && existing.height === rows
      ? existing
      : document.createElement('canvas')
  if (canvas.width !== cols) canvas.width = cols
  if (canvas.height !== rows) canvas.height = rows
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const image = ctx.createImageData(cols, rows)
  const data = image.data
  for (let i = 0; i < field.length; i++) {
    const g = field[i] <= 0 ? 0 : field[i] >= 1 ? 255 : Math.round(field[i] * 255)
    const o = i * 4
    data[o] = g
    data[o + 1] = g
    data[o + 2] = g
    data[o + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}
