import { Euler, Quaternion, Vector3 } from 'three'

/** Cruising blue whales move slowly and beat their flukes once every several seconds. */
export const CRUISE_SPEED = 2.2
export const FLUKE_PERIOD = 7.5

const RADIUS = 85
const ANGULAR_SPEED = CRUISE_SPEED / RADIUS

function pathPoint(t: number, target: Vector3) {
  const a = t * ANGULAR_SPEED
  const radius = RADIUS + 11 * Math.sin(a * 3 + 0.6)
  return target.set(
    Math.cos(a) * radius,
    -23 + 4.2 * Math.sin(a * 2.3) + 1.6 * Math.sin(a * 5.1 + 2),
    -Math.sin(a) * radius,
  )
}

export interface WhalePose {
  position: Vector3
  quaternion: Quaternion
  /** Heading only, for cameras that must not inherit pitch and roll. */
  heading: Quaternion
  swimPhase: number
  /** Spine curvature coefficient: lateral offset = bend * z². */
  bend: number
}

export function createWhalePose(): WhalePose {
  return { position: new Vector3(), quaternion: new Quaternion(), heading: new Quaternion(), swimPhase: 0, bend: 0 }
}

const before = new Vector3()
const after = new Vector3()
const ahead = new Vector3()
const behind = new Vector3()
const euler = new Euler(0, 0, 0, 'YXZ')

const yawOf = (from: Vector3, to: Vector3) => Math.atan2(to.x - from.x, to.z - from.z)
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** The whale's pose is a pure function of time, so cameras can anticipate it. */
export function whalePose(time: number, out: WhalePose): WhalePose {
  const { position } = out
  pathPoint(time, position)
  pathPoint(time - 1, before)
  pathPoint(time + 1, after)
  const yaw = yawOf(before, after)
  const pitch = Math.atan2(after.y - before.y, Math.hypot(after.x - before.x, after.z - before.z))
  pathPoint(time - 5, behind)
  pathPoint(time + 5, ahead)
  const turnRate = wrap(yawOf(position, ahead) - yawOf(behind, position)) / 5
  const curvature = turnRate / CRUISE_SPEED
  out.swimPhase = (time / FLUKE_PERIOD) * Math.PI * 2
  out.bend = curvature * 0.5
  const bob = 0.012 * Math.sin(out.swimPhase - 1.2)
  euler.set(-pitch + bob, yaw, -turnRate * 2.4 + 0.03 * Math.sin(time * 0.11))
  out.quaternion.setFromEuler(euler)
  euler.set(0, yaw, 0)
  out.heading.setFromEuler(euler)
  return out
}
