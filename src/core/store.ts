import { create } from 'zustand'
import { detectLanguage, storeLanguage, type Language } from '../i18n/languages'
import type { LineId } from '../narrative/script'
import { detectQuality, type QualityTier } from './quality'

/** Narrative phase of the film. */
export type Phase = 'gate' | 'intro' | 'experience'

export type Weather = 'sunny' | 'overcast'

/** How the camera is being driven once inside the experience. */
export type CameraMode = 'cinematic' | 'follow' | 'observe' | 'free' | 'surface'

interface ExperienceState {
  phase: Phase
  introReady: boolean
  cameraMode: CameraMode
  /** Animal of the pod being followed and described. */
  focusId: string
  speciesOpen: boolean
  uiHidden: boolean
  soundOn: boolean
  weather: Weather
  language: Language
  quality: QualityTier
  /** Set once the visitor picks a quality: the governor then stops changing it. */
  qualityLocked: boolean
  /** Line of narration on screen. */
  caption: LineId | null
  /** Camera depth in metres below the surface (negative when airborne). */
  depth: number
  begin: (withSound: boolean) => void
  finishIntro: () => void
  enter: () => void
  setCameraMode: (mode: CameraMode) => void
  follow: (id: string) => void
  setSpeciesOpen: (open: boolean) => void
  toggleUi: () => void
  toggleSound: () => void
  toggleWeather: () => void
  chooseQuality: (quality: QualityTier) => void
  setCaption: (caption: LineId | null) => void
  setLanguage: (language: Language) => void
  setDepth: (depth: number) => void
}

export const useExperience = create<ExperienceState>((set) => ({
  phase: 'gate',
  introReady: false,
  cameraMode: 'cinematic',
  focusId: 'mother',
  speciesOpen: false,
  uiHidden: false,
  soundOn: false,
  weather: 'sunny',
  language: detectLanguage(),
  quality: detectQuality(),
  qualityLocked: false,
  caption: null,
  depth: 0,
  begin: (withSound) => set({ phase: 'intro', soundOn: withSound }),
  finishIntro: () => set({ introReady: true }),
  enter: () => set({ phase: 'experience', cameraMode: 'cinematic' }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  follow: (focusId) => set({ focusId, cameraMode: 'follow', speciesOpen: true }),
  setSpeciesOpen: (speciesOpen) => set({ speciesOpen }),
  toggleUi: () => set((s) => ({ uiHidden: !s.uiHidden })),
  toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
  toggleWeather: () => set((s) => ({ weather: s.weather === 'sunny' ? 'overcast' : 'sunny' })),
  chooseQuality: (quality) => set({ quality, qualityLocked: true }),
  setCaption: (caption) => set({ caption }),
  setLanguage: (language) => {
    storeLanguage(language)
    document.documentElement.lang = language
    set({ language })
  },
  setDepth: (depth) => set({ depth }),
}))
