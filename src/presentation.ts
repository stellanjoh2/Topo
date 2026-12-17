import { useStore } from './store'

export function enterPresentation(): void {
  useStore.getState().setPresenting(true)
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {})
  }
}

export function exitPresentation(): void {
  useStore.getState().setPresenting(false)
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
}

export function togglePresentation(): void {
  if (useStore.getState().presenting) exitPresentation()
  else enterPresentation()
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}
