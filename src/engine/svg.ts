import type { Polyline } from '../types'
import { fieldMapper } from './map'

function round(n: number): string {
  const v = Math.round(n * 100) / 100
  return Object.is(v, -0) ? '0' : String(v)
}

function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function pathData(line: Polyline, map: ReturnType<typeof fieldMapper>): string {
  let d = ''
  for (let i = 0; i < line.xs.length; i++) {
    const x = round(map.x(line.xs[i]))
    const y = round(map.y(line.ys[i]))
    d += i === 0 ? `M${x} ${y}` : `L${x} ${y}`
  }
  if (line.closed) d += 'Z'
  return d
}

export function contoursToSvg(
  lines: Polyline[],
  cols: number,
  rows: number,
  artW: number,
  artH: number,
  foreground: string,
  background: string,
  lineWidth: number,
  sourceHref: string | null = null,
): string {
  const map = fieldMapper(cols, rows, artW, artH)
  const groups = new Map<string, { threshold: number; alpha: number; paths: string[] }>()
  for (const line of lines) {
    if (line.xs.length < 2) continue
    const key = line.threshold.toFixed(5)
    let group = groups.get(key)
    if (!group) {
      group = { threshold: line.threshold, alpha: line.alpha, paths: [] }
      groups.set(key, group)
    }
    group.paths.push(`<path d="${pathData(line, map)}"/>`)
  }
  const ordered = [...groups.values()].sort((a, b) => a.threshold - b.threshold)
  const stroke = sourceHref ? 'url(#source-color)' : foreground
  const body: string[] = []
  body.push(`<?xml version="1.0" encoding="UTF-8"?>`)
  body.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${artW}" height="${artH}" viewBox="0 0 ${artW} ${artH}" fill="none" overflow="hidden">`,
  )
  body.push(`<title>TOPO</title>`)
  if (sourceHref) {
    const { x, y, w, h } = map.image
    const href = xml(sourceHref)
    body.push(
      `<defs><pattern id="source-color" patternUnits="userSpaceOnUse" width="${artW}" height="${artH}"><image href="${href}" xlink:href="${href}" x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" preserveAspectRatio="none"/></pattern></defs>`,
    )
  }
  body.push(`<rect width="100%" height="100%" fill="${background}"/>`)
  ordered.forEach((group, index) => {
    const id = String(index + 1).padStart(2, '0')
    const opacity = round(group.alpha)
    body.push(
      `<g id="elevation-${id}" data-elevation="${group.threshold.toFixed(4)}" fill="none" stroke="${stroke}" stroke-width="${lineWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${opacity}">`,
    )
    for (const path of group.paths) body.push(path)
    body.push(`</g>`)
  })
  body.push(`</svg>`)
  return body.join('\n')
}
