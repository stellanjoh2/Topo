import { useEffect, useState } from 'react'
import { createSampleCanvas, isImageFile, loadImageFile } from './lib/images'
import { exitPresentation, isTypingTarget, togglePresentation } from './presentation'
import { useStore } from './store'
import { Inspector } from './ui/Inspector'
import { Timeline } from './ui/Timeline'
import { Toolbar } from './ui/Toolbar'
import { Viewport } from './ui/Viewport'

export function App() {
  const presenting = useStore((state) => state.presenting)
  const setImage = useStore((state) => state.setImage)
  const setStatus = useStore((state) => state.setStatus)
  const [dropping, setDropping] = useState(false)

  useEffect(() => {
    setImage(createSampleCanvas(), 'Sample')
  }, [setImage])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || isTypingTarget(event.target)) return
      if (event.key === 'h' || event.key === 'H') {
        if (event.metaKey || event.ctrlKey || event.altKey) return
        event.preventDefault()
        togglePresentation()
      } else if (event.key === ' ') {
        event.preventDefault()
        useStore.getState().togglePlaying()
      } else if (event.key === 'Escape' && useStore.getState().presenting) {
        exitPresentation()
      }
    }
    const onFullscreen = () => {
      if (!document.fullscreenElement && useStore.getState().presenting) {
        useStore.getState().setPresenting(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFullscreen)
    }
  }, [])

  useEffect(() => {
    if (!presenting) {
      document.body.classList.remove('cursor-hidden')
      return
    }
    let timer = window.setTimeout(() => document.body.classList.add('cursor-hidden'), 2000)
    const move = () => {
      document.body.classList.remove('cursor-hidden')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => document.body.classList.add('cursor-hidden'), 2000)
    }
    window.addEventListener('mousemove', move)
    return () => {
      window.removeEventListener('mousemove', move)
      window.clearTimeout(timer)
      document.body.classList.remove('cursor-hidden')
    }
  }, [presenting])

  useEffect(() => {
    let depth = 0
    const onDragEnter = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      depth += 1
      setDropping(true)
    }
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
    }
    const onDragLeave = () => {
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDropping(false)
    }
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      depth = 0
      setDropping(false)
      const file = event.dataTransfer?.files?.[0]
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
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (!item.type.startsWith('image/')) continue
        const file = item.getAsFile()
        if (!file) continue
        event.preventDefault()
        loadImageFile(file).then(
          (canvas) => setImage(canvas, file.name || 'Pasted image'),
          (error: unknown) => setStatus(error instanceof Error ? error.message : 'Could not read that image'),
        )
        return
      }
    }
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('paste', onPaste)
    }
  }, [setImage, setStatus])

  return (
    <div className={presenting ? 'app presenting' : 'app'}>
      <Viewport />
      <Toolbar />
      <Inspector />
      <Timeline />
      {dropping ? (
        <div className="drop-overlay">
          <div>
            <strong>Drop image</strong>
            <span>PNG, JPEG, WebP, SVG</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}
