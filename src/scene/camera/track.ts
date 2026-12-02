import { Vector3 } from 'three'

export interface Key {
  t: number
  v: Vector3
}

/** Time-parameterised Catmull–Rom through uneven keyframes. */
export function sampleTrack(keys: Key[], t: number, out: Vector3): Vector3 {
  const last = keys.length - 1
  if (t <= keys[0].t) return out.copy(keys[0].v)
  if (t >= keys[last].t) return out.copy(keys[last].v)
  let i = 0
  while (t > keys[i + 1].t) i++
  const p0 = keys[i]
  const p1 = keys[i + 1]
  const before = keys[Math.max(0, i - 1)]
  const after = keys[Math.min(last, i + 2)]
  const h = p1.t - p0.t
  const u = (t - p0.t) / h
  const u2 = u * u
  const u3 = u2 * u
  for (const axis of ['x', 'y', 'z'] as const) {
    const flat = p0.v[axis] === p1.v[axis]
    const m0 = flat || i === 0 ? 0 : ((p1.v[axis] - before.v[axis]) / (p1.t - before.t)) * h
    const m1 = flat || i + 1 === last ? 0 : ((after.v[axis] - p0.v[axis]) / (after.t - p0.t)) * h
    out[axis] =
      (2 * u3 - 3 * u2 + 1) * p0.v[axis] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1.v[axis] + (u3 - u2) * m1
  }
  return out
}

/** Moves between two viewpoints by orbiting a centre, so the lens never cuts through the animal. */
export function orbitBlend(from: Vector3, to: Vector3, centre: Vector3, t: number, out: Vector3): Vector3 {
  const ax = from.x - centre.x
  const az = from.z - centre.z
  const bx = to.x - centre.x
  const bz = to.z - centre.z
  const angleA = Math.atan2(ax, az)
  let delta = Math.atan2(bx, bz) - angleA
  delta = Math.atan2(Math.sin(delta), Math.cos(delta))
  const radius = Math.hypot(ax, az) * (1 - t) + Math.hypot(bx, bz) * t
  const angle = angleA + delta * t
  return out.set(centre.x + Math.sin(angle) * radius, from.y * (1 - t) + to.y * t, centre.z + Math.cos(angle) * radius)
}
