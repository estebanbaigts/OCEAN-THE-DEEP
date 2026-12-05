import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { MathUtils, Vector3 } from 'three'
import { useExperience } from '../../core/store'

const DEFAULT_ORBIT = { azimuth: 1.25, elevation: 0.06, distance: 31 }
const MOVEMENT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

/** Pointer, wheel and keyboard state consumed by the interactive camera modes. */
export function useCameraInput() {
  const element = useThree((s) => s.gl.domElement)

  const controller = useMemo(() => {
    const orbit = { ...DEFAULT_ORBIT }
    const look = { yaw: 0, pitch: 0 }
    const keys = new Set<string>()
    /** Distance still to travel from pinch or wheel input while exploring. */
    const glide = { distance: 0 }
    const forward = new Vector3()
    const right = new Vector3()
    const direction = (out: Vector3) =>
      out.set(Math.sin(look.yaw) * Math.cos(look.pitch), Math.sin(look.pitch), Math.cos(look.yaw) * Math.cos(look.pitch))
    return {
      orbit,
      look,
      keys,
      glide,
      direction,
      resetOrbit: () => Object.assign(orbit, DEFAULT_ORBIT),
      aim(towards: Vector3) {
        const n = towards.clone().normalize()
        look.yaw = Math.atan2(n.x, n.z)
        look.pitch = Math.asin(MathUtils.clamp(n.y, -1, 1))
      },
      move(position: Vector3, delta: number) {
        const held = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0)
        const speed = (held('ShiftLeft', 'ShiftRight') ? 22 : 9) * delta
        direction(forward)
        right.set(-forward.z, 0, forward.x).normalize()
        position.addScaledVector(forward, (held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')) * speed)
        position.addScaledVector(right, (held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')) * speed)
        position.y += (held('KeyE', 'Space') - held('KeyQ', 'KeyC')) * speed
        const step = glide.distance * Math.min(1, delta * 4)
        position.addScaledVector(forward, step)
        glide.distance -= step
      },
    }
  }, [])

  useEffect(() => {
    const { orbit, look, keys, glide } = controller
    const pointers = new Map<number, { x: number; y: number }>()
    let pinch = 0
    const down = (e: PointerEvent) => pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      pinch = 0
    }
    const zoom = (amount: number) => {
      if (useExperience.getState().cameraMode === 'free') glide.distance = MathUtils.clamp(glide.distance + (1 - amount) * 30, -30, 30)
      else orbit.distance = MathUtils.clamp(orbit.distance * amount, 9, 70)
    }
    const moved = (e: PointerEvent) => {
      const last = pointers.get(e.pointerId)
      if (!last) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last.x = e.clientX
      last.y = e.clientY
      const mode = useExperience.getState().cameraMode
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        const gap = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch) zoom(pinch / gap)
        pinch = gap
      } else if (mode === 'follow') {
        orbit.azimuth -= dx * 0.005
        orbit.elevation = MathUtils.clamp(orbit.elevation + dy * 0.004, -1.15, 1.15)
      } else if (mode === 'free' || mode === 'surface') {
        look.yaw += dx * 0.0032
        look.pitch = MathUtils.clamp(look.pitch + dy * 0.0032, -1.35, 1.35)
      }
    }
    const wheel = (e: WheelEvent) => zoom(Math.exp(e.deltaY * 0.0009))
    const keyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLSelectElement) return
      if (e.target instanceof Element && e.target.closest('dialog')) return
      if (useExperience.getState().cameraMode === 'free' && MOVEMENT_KEYS.has(e.code)) {
        // Swimming keys must not also press whichever button last had focus.
        e.preventDefault()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      }
      keys.add(e.code)
    }
    // macOS never reports the release of keys held together with Command.
    const keyUp = (e: KeyboardEvent) => (e.key === 'Meta' || e.key === 'Control' ? keys.clear() : keys.delete(e.code))
    const clear = () => keys.clear()
    const unsubscribe = useExperience.subscribe((state, previous) => {
      if (state.cameraMode === previous.cameraMode) return
      keys.clear()
      glide.distance = 0
    })

    element.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('pointermove', moved)
    element.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', clear)
    return () => {
      unsubscribe()
      element.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('pointermove', moved)
      element.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', clear)
    }
  }, [controller, element])

  return controller
}
