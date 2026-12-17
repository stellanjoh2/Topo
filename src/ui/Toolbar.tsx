import { useRef } from 'react'
import { isImageFile, loadImageFile } from '../lib/images'
import { togglePresentation } from '../presentation'
import { exportPng, exportSvg } from '../render/exportFrame'
import { resetView } from '../runtime'
import { useStore } from '../store'

export function Toolbar() {
  const input = useRef<HTMLInputElement>(null)
  const presenting = useStore((state) => state.presenting)
  const imageName = useStore((state) => state.imageName)
  const resetParams = useStore((state) => state.resetParams)
  const setImage = useStore((state) => state.setImage)
  const setStatus = useStore((state) => state.setStatus)

  const openFile = (file: File | undefined) => {
    if (!file) return
    if (!isImageFile(file)) {
      setStatus('Use a PNG, JPEG, WebP, or SVG.')
      return
    }
    loadImageFile(file).then(
      (canvas) => setImage(canvas, file.name),
      (error: unknown) => setStatus(error instanceof Error ? error.message : 'Could not read that image'),
    )
  }

  return (
    <header className="toolbar chrome" inert={presenting ? true : undefined}>
      <div className="brand">
        <span className="mark" />
        <span className="word">TOPO</span>
      </div>
      <button type="button" onClick={() => input.current?.click()} title="Import PNG, JPEG, WebP, or SVG">
        Import
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
        hidden
        onChange={(event) => {
          openFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <span className="image-name" title={imageName}>
        {imageName}
      </span>
      <div className="spacer" />
      <button type="button" onClick={resetView} title="Fit the artboard">
        Fit
      </button>
      <button type="button" onClick={resetParams} title="Reset parameters">
        Reset
      </button>
      <button type="button" onClick={exportSvg} title="Export the current frame as SVG">
        SVG
      </button>
      <button type="button" onClick={exportPng} title="Export the current frame as PNG at 2×">
        PNG
      </button>
      <button type="button" className="present" onClick={togglePresentation} title="Presentation (H)">
        Present
      </button>
    </header>
  )
}
