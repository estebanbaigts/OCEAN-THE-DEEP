import { Vector3 } from 'three'
import { BODY_LENGTH, FLUKE_HINGE } from '../whale/anatomy'

/**
 * A skeleton of points on the skin of the whale (metres at scale 1), moved with
 * the same swimming equations as the mesh. Wherever one of them crosses the sea
 * surface, water is thrown.
 */
export interface Probe {
  rest: Vector3
  /** Metres of skin this point stands for: wider parts throw more water. */
  width: number
}

// Station (0 snout, 1 tail), half width and height of the back, read from the model.
const PROFILE: [s: number, width: number, top: number][] = [
  [0.04, 0.75, 0.55], [0.1, 1.2, 0.85], [0.19, 1.45, 1.5], [0.28, 1.55, 1.6], [0.4, 1.6, 1.65],
  [0.52, 1.35, 1.5], [0.64, 1.0, 1.2], [0.76, 0.65, 1.05], [0.86, 0.35, 0.65], [0.93, 0.25, 0.35],
]

export function createProbes(): Probe[] {
  const probes: Probe[] = []
  const add = (x: number, y: number, z: number, width: number) => probes.push({ rest: new Vector3(x, y, z), width })
  for (const [s, width, top] of PROFILE) {
    const z = BODY_LENGTH * (0.5 - s)
    add(0, top, z, width)
    add(width * 0.85, top * 0.45, z, width * 0.8)
    add(-width * 0.85, top * 0.45, z, width * 0.8)
  }
  add(0, 2.05, -6.4, 0.3) // dorsal fin
  const tail = -BODY_LENGTH / 2
  for (const x of [-3.2, -2.3, -1.4, -0.6, 0.6, 1.4, 2.3, 3.2]) add(x, 0, tail + 0.35 + (1 - Math.abs(x) / 3.2) * 0.5, 1)
  return probes
}

/** CPU twin of `swimDeform` in shaders/swim.ts, for the spine and the flukes. */
export function swimPoint(rest: Vector3, phase: number, amplitude: number, bend: number, out: Vector3): Vector3 {
  out.copy(rest)
  const hinge = -BODY_LENGTH / 2 + FLUKE_HINGE
  const t = Math.min(1, Math.max(0, (hinge - out.z) / 1.5))
  const weight = t * t * (3 - 2 * t)
  if (weight > 0) {
    const pitch = 0.3 * Math.cos(phase - 4.5)
    const y = out.y
    const z = out.z - hinge
    out.y += (y * Math.cos(pitch) - z * Math.sin(pitch) - y) * weight
    out.z += (hinge + y * Math.sin(pitch) + z * Math.cos(pitch) - out.z) * weight
  }
  const offset = (z: number) => {
    const s = Math.min(1.12, Math.max(-0.05, 0.5 - z / BODY_LENGTH))
    return amplitude * (0.055 - 0.3 * s + 1.245 * s * s) * Math.sin(phase - s * 3.9)
  }
  const z = out.z
  const angle = Math.atan((offset(z + 0.25) - offset(z - 0.25)) / 0.5)
  const y = out.y
  out.y = offset(z) + y * Math.cos(angle)
  out.z = z - y * Math.sin(angle)
  out.x += bend * out.z * out.z
  return out
}
