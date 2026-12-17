export interface Mapper {
  x(gx: number): number
  y(gy: number): number
  image: { x: number; y: number; w: number; h: number }
}

/** Map marching-squares node coordinates into the artboard, fitting the field. */
export function fieldMapper(cols: number, rows: number, artW: number, artH: number): Mapper {
  const s = Math.min(artW / cols, artH / rows)
  const dw = cols * s
  const dh = rows * s
  const ox = (artW - dw) / 2
  const oy = (artH - dh) / 2
  return {
    x: (gx) => ox + (gx + 0.5) * s,
    y: (gy) => oy + (gy + 0.5) * s,
    image: { x: ox, y: oy, w: dw, h: dh },
  }
}
