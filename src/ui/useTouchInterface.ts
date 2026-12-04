import { useEffect } from 'react'
import { useExperience } from '../core/store'

const REST_MS = 5000

/** Phones and tablets: the controls leave after a few seconds; a tap on the water brings them back or sends them away. */
export function useTouchInterface() {
  const phase = useExperience((s) => s.phase)
  const idle = useExperience((s) => s.uiIdle)
  const reading = useExperience((s) => s.speciesOpen)
  const travelling = useExperience((s) => s.pendingZone !== null)

  useEffect(() => {
    if (phase !== 'experience' || !window.matchMedia('(pointer: coarse)').matches) return
    const { setUiIdle } = useExperience.getState()
    let timer = 0
    let start = { x: 0, y: 0 }
    const wait = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setUiIdle(true), REST_MS)
    }
    const down = (e: PointerEvent) => {
      start = { x: e.clientX, y: e.clientY }
      wait()
    }
    // Runs after the scene's own click handling, so a tap that opened an animal's notes keeps the controls.
    const tap = (e: MouseEvent) => {
      if (!(e.target instanceof HTMLCanvasElement) || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return
      setUiIdle(!useExperience.getState().uiIdle)
    }
    wait()
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', wait)
    window.addEventListener('click', tap)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', wait)
      window.removeEventListener('click', tap)
    }
  }, [phase, idle, reading, travelling])
}
