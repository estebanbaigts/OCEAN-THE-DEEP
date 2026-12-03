import { Euler, Quaternion, Vector3 } from 'three'

/** Cruising blue whales move slowly and beat their flukes once every several seconds. */
export const CRUISE_SPEED = 2.2
export const FLUKE_PERIOD = 7.5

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

/** A slow, wavering round of the open sea. */
export interface Route {
  /** Metres per second, and seconds per fluke beat. */
  speed: number
  flukePeriod: number
  radius: number
  /** Metres by which the radius wavers. */
  waver: number
  depth: number
  /** Amplitudes in metres of the two slow changes of depth. */
  rise: [number, number]
}

export interface Path {
  speed: number
  /** A pure function of time, so cameras can anticipate it. */
  pose: (time: number, out: WhalePose) => WhalePose
}

export function createPath({ speed, flukePeriod, radius: mean, waver, depth, rise }: Route): Path {
  const angularSpeed = speed / mean

  function pathPoint(t: number, target: Vector3) {
    const a = t * angularSpeed
    const radius = mean + waver * Math.sin(a * 3 + 0.6)
    return target.set(
      Math.cos(a) * radius,
      depth + rise[0] * Math.sin(a * 2.3) + rise[1] * Math.sin(a * 5.1 + 2),
      -Math.sin(a) * radius,
    )
  }

  return tracePath(pathPoint, speed, flukePeriod)
}

/** Heading, banking and body wave of an animal following a track at about `speed`. */
export function tracePath(pathPoint: (time: number, target: Vector3) => Vector3, speed: number, flukePeriod: number): Path {
  function pose(time: number, out: WhalePose): WhalePose {
    const { position } = out
    pathPoint(time, position)
    pathPoint(time - 1, before)
    pathPoint(time + 1, after)
    const yaw = yawOf(before, after)
    const pitch = Math.atan2(after.y - before.y, Math.hypot(after.x - before.x, after.z - before.z))
    pathPoint(time - 5, behind)
    pathPoint(time + 5, ahead)
    const turnRate = wrap(yawOf(position, ahead) - yawOf(behind, position)) / 5
    const curvature = turnRate / speed
    out.swimPhase = (time / flukePeriod) * Math.PI * 2
    out.bend = curvature * 0.5
    const bob = 0.012 * Math.sin(out.swimPhase - 1.2)
    euler.set(-pitch + bob, yaw, -turnRate * 2.4 + 0.03 * Math.sin(time * 0.11))
    out.quaternion.setFromEuler(euler)
    euler.set(0, yaw, 0)
    out.heading.setFromEuler(euler)
    return out
  }

  return { speed, pose }
}

export const BLUE_PATH = createPath({ speed: CRUISE_SPEED, flukePeriod: FLUKE_PERIOD, radius: 85, waver: 11, depth: -23, rise: [4.2, 1.6] })
/** Shallower and tighter than the blue whales' round. A staging choice. */
export const HUMPBACK_PATH = createPath({ speed: 1.6, flukePeriod: 5.6, radius: 62, waver: 6, depth: -14, rise: [2.4, 0.8] })

/** Pose of the leading blue whale. */
export const whalePose = BLUE_PATH.pose
