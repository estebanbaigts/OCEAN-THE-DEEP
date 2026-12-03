import { Vector3 } from 'three'
import type { WhaleModel } from '../whale/anatomy'

/**
 * A skeleton of points on the skin of a whale (metres at scale 1), moved with
 * the same swimming equations as the mesh. Wherever one of them crosses the sea
 * surface, water is thrown.
 */
export interface Probe {
  rest: Vector3
  /** Metres of skin this point stands for: wider parts throw more water. */
  width: number
}

/** Spanwise stations of the probes along the trailing edge of the flukes, as fractions of the half span. */
const FLUKE_SPAN = [-1, -0.72, -0.44, -0.19, 0.19, 0.44, 0.72, 1]

export function createProbes({ length, profile, dorsal, fluke }: WhaleModel): Probe[] {
  const probes: Probe[] = []
  const add = (x: number, y: number, z: number, width: number) => probes.push({ rest: new Vector3(x, y, z), width })
  for (const [s, width, top] of profile) {
    const z = length * (0.5 - s)
    add(0, top, z, width)
    add(width * 0.85, top * 0.45, z, width * 0.8)
    add(-width * 0.85, top * 0.45, z, width * 0.8)
  }
  add(0, dorsal.y, dorsal.z, dorsal.width)
  const tail = -length / 2
  for (const f of FLUKE_SPAN) add(f * fluke.halfSpan, fluke.y, tail + fluke.inset + (1 - Math.abs(f)) * fluke.sweep, fluke.halfSpan / 3.2)
  return probes
}

/** CPU twin of `swimDeform` in shaders/swim.ts, for the spine and the flukes. */
export function swimPoint({ length, fluke }: WhaleModel, rest: Vector3, phase: number, amplitude: number, bend: number, out: Vector3): Vector3 {
  out.copy(rest)
  const hinge = -length / 2 + fluke.hinge
  const t = Math.min(1, Math.max(0, (hinge - out.z) / fluke.ramp))
  const weight = t * t * (3 - 2 * t)
  if (weight > 0) {
    const pitch = 0.3 * Math.cos(phase - 4.5)
    const y = out.y - fluke.y
    const z = out.z - hinge
    out.y += (y * Math.cos(pitch) - z * Math.sin(pitch) - y) * weight
    out.z += (hinge + y * Math.sin(pitch) + z * Math.cos(pitch) - out.z) * weight
  }
  const offset = (z: number) => {
    const s = Math.min(1.12, Math.max(-0.05, 0.5 - z / length))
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
