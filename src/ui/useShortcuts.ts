import { useEffect } from 'react'
import { useExperience, type CameraMode } from '../core/store'

export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.()
}

const MODE_KEYS: Record<string, CameraMode> = { Digit1: 'cinematic', Digit2: 'follow', Digit3: 'observe', Digit4: 'free' }

export function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const state = useExperience.getState()
      if (state.phase !== 'experience') return
      // Letters are read as typed, so that M is M on AZERTY too.
      const letter = event.key.toLowerCase()
      if (letter === 'h') state.toggleUi()
      else if (letter === 'f') toggleFullscreen()
      else if (letter === 'm') state.toggleSound()
      else if (letter === 't') state.toggleWeather()
      else if (event.code === 'Escape') {
        if (state.uiHidden) state.toggleUi()
        state.setSpeciesOpen(false)
      } else if (MODE_KEYS[event.code]) state.setCameraMode(MODE_KEYS[event.code])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
