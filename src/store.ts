import { create } from 'zustand'
import type { Aspect, Params, ViewMode } from './types'
import { defaultParams } from './types'

interface State {
  params: Params
  setParam: <K extends keyof Params>(key: K, value: Params[K]) => void
  resetParams: () => void
  image: HTMLCanvasElement | null
  imageName: string
  imageRev: number
  setImage: (image: HTMLCanvasElement, name: string) => void
  status: string | null
  setStatus: (status: string | null) => void
  viewMode: ViewMode
  setViewMode: (mode: ViewMode) => void
  aspect: Aspect
  setAspect: (aspect: Aspect) => void
  playing: boolean
  togglePlaying: () => void
  presenting: boolean
  setPresenting: (presenting: boolean) => void
}

export const useStore = create<State>((set) => ({
  params: { ...defaultParams },
  setParam: (key, value) => set((state) => ({ params: { ...state.params, [key]: value } })),
  resetParams: () => set({ params: { ...defaultParams } }),
  image: null,
  imageName: 'Sample',
  imageRev: 0,
  setImage: (image, imageName) =>
    set((state) => ({ image, imageName, imageRev: state.imageRev + 1, status: null })),
  status: null,
  setStatus: (status) => set({ status }),
  viewMode: 'output',
  setViewMode: (viewMode) => set({ viewMode }),
  aspect: '1:1',
  setAspect: (aspect) => set({ aspect }),
  playing: true,
  togglePlaying: () => set((state) => ({ playing: !state.playing })),
  presenting: false,
  setPresenting: (presenting) => set({ presenting }),
}))
