import { create } from 'zustand'
import { detectQuality, type QualityTier } from './quality'

/** Narrative phase of the film. */
export type Phase = 'gate' | 'intro' | 'experience'

/** How the camera is being driven once inside the experience. */
export type CameraMode = 'cinematic' | 'follow' | 'observe' | 'free' | 'surface'

interface ExperienceState {
  phase: Phase
  introReady: boolean
  cameraMode: CameraMode
  speciesOpen: boolean
  uiHidden: boolean
  soundOn: boolean
  quality: QualityTier
  caption: string | null
  /** Camera depth in metres below the surface (negative when airborne). */
  depth: number
  begin: (withSound: boolean) => void
  finishIntro: () => void
  enter: () => void
  setCameraMode: (mode: CameraMode) => void
  followWhale: () => void
  setSpeciesOpen: (open: boolean) => void
  toggleUi: () => void
  toggleSound: () => void
  setQuality: (quality: QualityTier) => void
  setCaption: (caption: string | null) => void
  setDepth: (depth: number) => void
}

export const useExperience = create<ExperienceState>((set) => ({
  phase: 'gate',
  introReady: false,
  cameraMode: 'cinematic',
  speciesOpen: false,
  uiHidden: false,
  soundOn: false,
  quality: detectQuality(),
  caption: null,
  depth: 0,
  begin: (withSound) => set({ phase: 'intro', soundOn: withSound }),
  finishIntro: () => set({ introReady: true }),
  enter: () => set({ phase: 'experience', cameraMode: 'cinematic', caption: null }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  followWhale: () => set({ cameraMode: 'follow', speciesOpen: true }),
  setSpeciesOpen: (speciesOpen) => set({ speciesOpen }),
  toggleUi: () => set((s) => ({ uiHidden: !s.uiHidden })),
  toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
  setQuality: (quality) => set({ quality }),
  setCaption: (caption) => set({ caption }),
  setDepth: (depth) => set({ depth }),
}))
