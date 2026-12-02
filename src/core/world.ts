import { Vector3 } from 'three'

/**
 * Mutable per-frame state shared between scene systems. Kept outside React so
 * that 60 fps updates never trigger a re-render.
 */
export const world = {
  /** Simulation clock in seconds. Every animation is a function of this value. */
  time: 0,
  whalePosition: new Vector3(0, -22, 0),
  /** 0..1 progress of the opening film. */
  intro: 0,
}

/** Direction towards the sun, shared by the sky, the surface and all underwater lighting. */
export const SUN_DIRECTION = new Vector3(0.28, 0.88, 0.38).normalize()
