import { useEffect, useRef, useState } from 'react'
import { lerpHex } from '../color'
import { buildContours } from '../engine/contours'
import { processField } from '../engine/field'
import { contentRect, easeOutCubic, fullRect, lerpRect, placement, STAGE, type Rect } from '../layout'
import { PREVIEW_RESOLUTION, resampleSource } from '../lib/images'
import { paintComposition } from '../render/draw'
import { phaseOf, resetView, runtime, setClockTime } from '../runtime'
import { useStore } from '../store'
import { artSize, type Polyline } from '../types'

interface Shown {
  zoom: number
  panX: number
  panY: number
}

export function Viewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [zoomLabel, setZoomLabel] = useState(100)
  const presenting = useStore((state) => state.presenting)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const session = {
      mode: 'edit' as 'edit' | 'present' | 'to-present' | 'to-edit',
      rect: contentRect(window.innerWidth, window.innerHeight),
      artW: 1080,
      artH: 1080,
    }

    let raf = 0
    let last = performance.now()
    let wasPresenting = useStore.getState().presenting
    let booted = false
    let rect: Rect = session.rect
    let rectFrom = rect
    let rectTo = rect
    let shown: Shown = { zoom: runtime.zoom, panX: runtime.panX, panY: runtime.panY }
    let shownFrom = shown
    let shownTo = shown
    let surround = 0
    let surroundFrom = 0
    let surroundTo = 0
    let anim = 1
    let rawKey = ''
    let raw: Float32Array | null = null
    let cols = 0
    let rows = 0
    let gradedKey = ''
    let graded: Float32Array | null = null
    let contourKey = ''
    let lines: Polyline[] = []
    let fieldCanvas: HTMLCanvasElement | null = null
    let fieldKey = ''
    let labelZoom = 100
    let dragging = false
    let dragX = 0
    let dragY = 0
    let dragPanX = 0
    let dragPanY = 0

    const resizeBitmap = () => {
      const cssW = canvas.clientWidth || window.innerWidth
      const cssH = canvas.clientHeight || window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const bw = Math.max(1, Math.round(cssW * dpr))
      const bh = Math.max(1, Math.round(cssH * dpr))
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw
        canvas.height = bh
      }
      return { cssW, cssH, dpr }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (session.mode !== 'edit' || event.button !== 0) return
      dragging = true
      dragX = event.clientX
      dragY = event.clientY
      dragPanX = runtime.panX
      dragPanY = runtime.panY
      canvas.setPointerCapture(event.pointerId)
    }
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return
      runtime.panX = dragPanX + (event.clientX - dragX)
      runtime.panY = dragPanY + (event.clientY - dragY)
    }
    const onPointerUp = () => {
      dragging = false
    }
    const onDblClick = () => {
      if (session.mode !== 'edit') return
      resetView()
    }
    const onWheel = (event: WheelEvent) => {
      if (session.mode !== 'edit') return
      event.preventDefault()
      const bounds = canvas.getBoundingClientRect()
      const cx = event.clientX - bounds.left
      const cy = event.clientY - bounds.top
      const place = placement(session.rect, session.artW, session.artH, runtime.zoom, runtime.panX, runtime.panY)
      const artX = (cx - place.ox) / place.scale
      const artY = (cy - place.oy) / place.scale
      const nextZoom = Math.min(12, Math.max(0.25, runtime.zoom * Math.exp(-event.deltaY * 0.0014)))
      const fit = Math.min(session.rect.w / session.artW, session.rect.h / session.artH)
      const nextScale = fit * nextZoom
      const nextOx = cx - artX * nextScale
      const nextOy = cy - artY * nextScale
      runtime.zoom = nextZoom
      runtime.panX = nextOx - (session.rect.x + session.rect.w / 2) + (session.artW * nextScale) / 2
      runtime.panY = nextOy - (session.rect.y + session.rect.h / 2) + (session.artH * nextScale) / 2
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('dblclick', onDblClick)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const state = useStore.getState()
      const { cssW, cssH, dpr } = resizeBitmap()
      const size = artSize(state.aspect)
      session.artW = size.w
      session.artH = size.h

      if (state.playing && !runtime.scrubbing) {
        let t = runtime.time + dt
        const dur = state.params.duration
        if (dur > 0) t = ((t % dur) + dur) % dur
        setClockTime(t)
      } else if (runtime.time > state.params.duration) {
        setClockTime(state.params.duration)
      }

      if (!booted) {
        rect = state.presenting ? fullRect(cssW, cssH) : contentRect(cssW, cssH)
        session.mode = state.presenting ? 'present' : 'edit'
        surround = state.presenting ? 1 : 0
        booted = true
        wasPresenting = state.presenting
      } else if (state.presenting !== wasPresenting) {
        rectFrom = rect
        shownFrom = shown
        surroundFrom = surround
        if (state.presenting) {
          session.mode = 'to-present'
          rectTo = fullRect(cssW, cssH)
          shownTo = { zoom: 1, panX: 0, panY: 0 }
          surroundTo = 1
        } else {
          session.mode = 'to-edit'
          rectTo = contentRect(cssW, cssH)
          shownTo = { zoom: runtime.zoom, panX: runtime.panX, panY: runtime.panY }
          surroundTo = 0
        }
        anim = 0
        wasPresenting = state.presenting
      }

      if (session.mode === 'edit') {
        rect = contentRect(cssW, cssH)
        shown = { zoom: runtime.zoom, panX: runtime.panX, panY: runtime.panY }
        surround = 0
      } else if (session.mode === 'present') {
        rect = fullRect(cssW, cssH)
        shown = { zoom: 1, panX: 0, panY: 0 }
        surround = 1
      } else {
        anim = Math.min(1, anim + dt / 0.34)
        const e = easeOutCubic(anim)
        rectTo = session.mode === 'to-present' ? fullRect(cssW, cssH) : contentRect(cssW, cssH)
        rect = lerpRect(rectFrom, rectTo, e)
        shown = {
          zoom: shownFrom.zoom + (shownTo.zoom - shownFrom.zoom) * e,
          panX: shownFrom.panX + (shownTo.panX - shownFrom.panX) * e,
          panY: shownFrom.panY + (shownTo.panY - shownFrom.panY) * e,
        }
        surround = surroundFrom + (surroundTo - surroundFrom) * e
        if (anim >= 1) session.mode = session.mode === 'to-present' ? 'present' : 'edit'
      }
      session.rect = rect

      if (state.image) {
        const nextRawKey = `${state.imageRev}`
        if (nextRawKey !== rawKey) {
          const sample = resampleSource(state.image, PREVIEW_RESOLUTION)
          raw = sample.raw
          cols = sample.cols
          rows = sample.rows
          rawKey = nextRawKey
          gradedKey = ''
        }
      }

      if (raw) {
        const p = state.params
        const nextGraded = `${rawKey}|${p.brightness}|${p.contrast}|${p.gamma}|${p.blur}|${p.invert}`
        if (nextGraded !== gradedKey) {
          graded = processField(raw, cols, rows, p)
          gradedKey = nextGraded
          contourKey = ''
          fieldKey = ''
        }
      }

      const phase = phaseOf(runtime.time, state.params.duration, state.params.speed * state.params.direction)
      if (graded) {
        const nextContour = `${gradedKey}|${state.params.density}|${state.params.smoothness}|${phase.toFixed(4)}`
        if (nextContour !== contourKey) {
          try {
            lines = buildContours(graded, cols, rows, state.params.density, phase, state.params.smoothness)
          } catch (error) {
            console.error(error)
            lines = []
          }
          contourKey = nextContour
        }
      }

      const place = placement(rect, size.w, size.h, shown.zoom, shown.panX, shown.panY)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = lerpHex(STAGE, state.params.background, surround)
      ctx.fillRect(0, 0, cssW, cssH)
      ctx.setTransform(place.scale * dpr, 0, 0, place.scale * dpr, place.ox * dpr, place.oy * dpr)

      const showField = state.viewMode === 'heightfield'
      if (showField && graded && fieldKey !== gradedKey) {
        fieldCanvas = paintComposition(
          ctx,
          'heightfield',
          state.params,
          lines,
          graded,
          cols,
          rows,
          state.image,
          size.w,
          size.h,
          fieldCanvas,
        )
        fieldKey = gradedKey
      } else {
        fieldCanvas = paintComposition(
          ctx,
          state.viewMode,
          state.params,
          lines,
          graded,
          cols,
          rows,
          state.image,
          size.w,
          size.h,
          fieldCanvas,
        )
      }

      if (surround < 0.98) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.strokeStyle = `rgba(255,255,255,${(0.16 * (1 - surround)).toFixed(3)})`
        ctx.lineWidth = 1
        ctx.strokeRect(place.ox + 0.5, place.oy + 0.5, size.w * place.scale, size.h * place.scale)
      }

      const nextLabel = Math.round(runtime.zoom * 100)
      if (nextLabel !== labelZoom) {
        labelZoom = nextLabel
        setZoomLabel(nextLabel)
      }

      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('dblclick', onDblClick)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className={presenting ? 'stage is-presenting' : 'stage'} />
      <button
        type="button"
        className="zoom-readout"
        title="Reset view"
        onClick={() => {
          resetView()
          setZoomLabel(100)
        }}
      >
        {zoomLabel}%
      </button>
    </>
  )
}
