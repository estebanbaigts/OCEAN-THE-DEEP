import { create } from 'zustand'
import { detectLanguage, storeLanguage, type Language } from '../i18n/languages'
import type { LineId } from '../narrative/script'
import { hasSurfacer, ZONES, type ZoneId } from '../scene/environments/zones'
import { detectQuality, type QualityTier } from './quality'

/** Narrative phase of the film. */
export type Phase = 'gate' | 'intro' | 'experience'

export type Weather = 'sunny' | 'overcast'

/** How the camera is being driven once inside the experience. */
export type CameraMode = 'cinematic' | 'follow' | 'observe' | 'free' | 'surface'

interface ExperienceState {
  phase: Phase
  introReady: boolean
  /** Zone being shown. */
  zone: ZoneId
  /** Destination of the journey under way, until its veil has lifted. */
  pendingZone: ZoneId | null
  /** The journey under way ends in the view from the surface. */
  pendingSurface: boolean
  /** Zone whose scene has been drawn (or has failed to load). */
  readyZone: ZoneId | null
  cameraMode: CameraMode
  /** Animal of the pod being followed and described. */
  focusId: string
  speciesOpen: boolean
  uiHidden: boolean
  /** Touch screens: the controls have stepped back and leave the film alone. */
  uiIdle: boolean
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
  /** Goes to a zone, or up to the view from the surface above The Blue. */
  travel: (to: ZoneId | 'surface') => void
  /** Swaps the zones, once the veil hides everything. */
  arrive: () => void
  endTravel: () => void
  reportReady: (zone: ZoneId) => void
  follow: (id: string) => void
  setSpeciesOpen: (open: boolean) => void
  toggleUi: () => void
  setUiIdle: (idle: boolean) => void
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
  zone: 'blue',
  pendingZone: null,
  pendingSurface: false,
  readyZone: null,
  cameraMode: 'cinematic',
  focusId: 'mother',
  speciesOpen: false,
  uiHidden: false,
  uiIdle: false,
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
  // Only a zone with an animal that breathes has a view from the surface.
  setCameraMode: (cameraMode) => set((s) => (cameraMode === 'surface' && !hasSurfacer(s.zone) ? s : { cameraMode })),
  travel: (to) =>
    set((s) => {
      if (s.phase !== 'experience' || s.pendingZone) return s
      const surface = to === 'surface'
      const zone = surface ? 'blue' : to
      if (zone !== s.zone) return { pendingZone: zone, pendingSurface: surface }
      if (surface) return { cameraMode: 'surface' as const }
      // Choosing the zone one is floating above dives back into it.
      return s.cameraMode === 'surface' ? { cameraMode: 'cinematic' as const } : s
    }),
  arrive: () =>
    set((s) => {
      const zone = s.pendingZone
      if (!zone) return s
      return { zone, readyZone: null, focusId: ZONES[zone].members[0].id, speciesOpen: false, cameraMode: 'cinematic', caption: null }
    }),
  // The ascent starts once the veil has lifted, like the one asked for from within the zone.
  endTravel: () => set((s) => ({ pendingZone: null, pendingSurface: false, cameraMode: s.pendingSurface ? 'surface' : s.cameraMode })),
  reportReady: (readyZone) => set({ readyZone }),
  follow: (focusId) => set({ focusId, cameraMode: 'follow', speciesOpen: true }),
  setSpeciesOpen: (speciesOpen) => set({ speciesOpen }),
  toggleUi: () => set((s) => ({ uiHidden: !s.uiHidden })),
  // Notes the visitor opened are being read: the controls stay.
  setUiIdle: (uiIdle) => set((s) => ({ uiIdle: uiIdle && s.phase === 'experience' && !s.speciesOpen && !s.pendingZone })),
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
