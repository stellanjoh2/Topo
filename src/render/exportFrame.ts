import { buildContours } from '../engine/contours'
import { processField } from '../engine/field'
import { simplifyPolyline } from '../engine/polish'
import { contoursToSvg } from '../engine/svg'
import { resampleSource, EXPORT_RESOLUTION } from '../lib/images'
import { phaseOf, runtime } from '../runtime'
import { useStore } from '../store'
import { artSize, type Polyline } from '../types'
import { paintComposition } from './draw'

function slug(name: string): string {
  const base = name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return base || 'image'
}

function download(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function currentFrame(): {
  lines: Polyline[]
  cols: number
  rows: number
  artW: number
  artH: number
  image: HTMLCanvasElement
} | null {
  const { image, params, aspect } = useStore.getState()
  if (!image) return null
  const { raw, cols, rows } = resampleSource(image, EXPORT_RESOLUTION)
  const field = processField(raw, cols, rows, params)
  const phase = phaseOf(runtime.time, params.duration, params.speed * params.direction)
  const lines = buildContours(field, cols, rows, params.density, phase, params.smoothness).map((line) => {
    const simple = simplifyPolyline(line, 0.35)
    return { ...line, xs: simple.xs, ys: simple.ys, closed: simple.closed }
  })
  const { w: artW, h: artH } = artSize(aspect)
  return { lines, cols, rows, artW, artH, image }
}

export function exportSvg(): void {
  const frame = currentFrame()
  if (!frame) return
  const { params, imageName } = useStore.getState()
  const svg = contoursToSvg(
    frame.lines,
    frame.cols,
    frame.rows,
    frame.artW,
    frame.artH,
    params.foreground,
    params.background,
    params.lineWidth,
    params.colorMode === 'source' ? frame.image.toDataURL('image/png') : null,
  )
  download(`topo-${slug(imageName)}.svg`, new Blob([svg], { type: 'image/svg+xml' }))
}

export function exportPng(): void {
  const frame = currentFrame()
  if (!frame) return
  const { params, imageName } = useStore.getState()
  const scale = 2
  const canvas = document.createElement('canvas')
  canvas.width = frame.artW * scale
  canvas.height = frame.artH * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(scale, scale)
  paintComposition(
    ctx,
    'output',
    params,
    frame.lines,
    null,
    frame.cols,
    frame.rows,
    frame.image,
    frame.artW,
    frame.artH,
    null,
  )
  canvas.toBlob((blob) => {
    if (blob) download(`topo-${slug(imageName)}.png`, blob)
  }, 'image/png')
}
