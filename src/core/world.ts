import { Vector3 } from 'three'

/**
 * Mutable per-frame state shared between scene systems. Kept outside React so
 * that 60 fps updates never trigger a re-render.
 */
export const world = {
  /** Simulation clock in seconds. Every animation is a function of this value. */
  time: 0,
  /** Positions of the animals of the pod, in pod order. */
  whales: Array.from({ length: 5 }, () => new Vector3(0, -500, 0)),
  /** Clock time at which the visitor asked for a whale to come up and breathe. */
  surfaceRequest: null as number | null,
  /** 1 just after the lens leaves the water, drying to 0. */
  wet: 0,
  /** 0..1 progress of the opening film. */
  intro: 0,
}

/** Direction towards the sun, shared by the sky, the surface and all underwater lighting. */
export const SUN_DIRECTION = new Vector3(0.28, 0.62, 0.62).normalize()
