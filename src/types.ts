export const ASPECTS = {
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
  '21:9': { w: 2520, h: 1080 },
} as const

export type Aspect = keyof typeof ASPECTS

export type ViewMode = 'output' | 'heightfield' | 'original'

export type ColorMode = 'ink' | 'source'

export interface Params {
  brightness: number
  contrast: number
  gamma: number
  blur: number
  invert: boolean
  density: number
  lineWidth: number
  smoothness: number
  colorMode: ColorMode
  foreground: string
  background: string
  speed: number
  direction: 1 | -1
  duration: number
}

export const defaultParams: Params = {
  brightness: 0,
  contrast: 1.12,
  gamma: 1,
  blur: 1.4,
  invert: false,
  density: 16,
  lineWidth: 1.45,
  smoothness: 4,
  colorMode: 'ink',
  foreground: '#1a1a1a',
  background: '#efece3',
  speed: 1,
  direction: 1,
  duration: 8,
}

export interface RawContour {
  xs: Float32Array
  ys: Float32Array
  closed: boolean
}

export interface Polyline extends RawContour {
  threshold: number
  alpha: number
}

export function artSize(aspect: Aspect): { w: number; h: number } {
  return ASPECTS[aspect]
}
