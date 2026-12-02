import { Quaternion, Vector3 } from 'three'
import type { Localised } from '../../i18n/languages'
import { seaHeight } from '../ocean/seaState'
import { CRUISE_SPEED, createWhalePose, whalePose, type WhalePose } from './motion'
import { excursionStart, flukeUp, surfaceLift } from './surfacing'

export interface PodMember {
  id: string
  name: Localised
  /** Fraction of a 25 m adult. */
  scale: number
  /** Station relative to the leader: x to the left, y up, z ahead. */
  offset: Vector3
  /** Seconds per fluke beat: small animals beat faster. */
  flukePeriod: number
  /** Amplitude in metres of the slow drifting around the station. */
  wander: number
  /** 0 adult, 1 newborn colouring. */
  youth: number
  /** Whether this animal periodically rises to breathe. */
  surfaces: boolean
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export const POD: PodMember[] = [
  { id: 'mother', name: { en: 'Adult female', fr: 'Femelle adulte' }, scale: 1, offset: v(0, 0, 0), flukePeriod: 7.5, wander: 0, youth: 0, surfaces: false },
  { id: 'calf', name: { en: 'Calf', fr: 'Baleineau' }, scale: 0.37, offset: v(5.6, 2.1, 3.2), flukePeriod: 4.3, wander: 0.8, youth: 1, surfaces: false },
  { id: 'companion', name: { en: 'Adult', fr: 'Adulte' }, scale: 0.93, offset: v(-19, -5, -28), flukePeriod: 7.9, wander: 1.6, youth: 0, surfaces: false },
  { id: 'wanderer', name: { en: 'Adult', fr: 'Adulte' }, scale: 1.04, offset: v(37, 4, -36), flukePeriod: 8.3, wander: 2.2, youth: 0.1, surfaces: true },
  { id: 'juvenile', name: { en: 'Juvenile', fr: 'Jeune' }, scale: 0.56, offset: v(-15, 7, 9), flukePeriod: 5.7, wander: 1.9, youth: 0.55, surfaces: false },
]

export const memberIndex = (id: string) => Math.max(0, POD.findIndex((m) => m.id === id))

const lead = createWhalePose()
const station = new Vector3()
const turn = new Quaternion()
const AXIS_X = new Vector3(1, 0, 0)

/** Pose of one animal of the pod. Like the leader's, a pure function of time. */
export function memberPose(index: number, time: number, requested: number | null, out: WhalePose): WhalePose {
  const member = POD[index]
  // Followers travel the same path, a little ahead or behind, so the group turns together.
  const alongPath = time + member.offset.z / CRUISE_SPEED
  whalePose(alongPath, lead)
  const seed = index * 2.39
  station.set(
    member.offset.x + member.wander * Math.sin(time * 0.071 + seed),
    member.offset.y + member.wander * 0.55 * Math.sin(time * 0.113 + seed * 2),
    member.wander * 1.4 * Math.sin(time * 0.053 + seed * 3),
  )
  out.position.copy(station).applyQuaternion(lead.heading).add(lead.position)
  out.quaternion.copy(lead.quaternion)
  out.heading.copy(lead.heading)
  out.bend = lead.bend * member.scale
  out.swimPhase = (time / member.flukePeriod) * Math.PI * 2 + seed

  if (member.surfaces) {
    const lift = surfaceLift(time, requested)
    if (lift > 0) {
      const deep = out.position.y
      const top = seaHeight(out.position.x, out.position.z, time) - 0.7 * member.scale
      out.position.y = deep + (top - deep) * lift
      // Never look back past the start of this excursion, into one that a request has replaced.
      const earlier = Math.max(time - 0.5, excursionStart(time, requested))
      const climb = ((surfaceLift(time + 0.5, requested) - surfaceLift(earlier, requested)) * (top - deep)) / CRUISE_SPEED
      const attitude = -Math.max(-0.55, Math.min(0.55, Math.atan(climb * 0.55)))
      // Positive rotation about +x lowers the head and raises the flukes.
      turn.setFromAxisAngle(AXIS_X, attitude + flukeUp(time, requested) * 0.3)
      out.quaternion.multiply(turn)
    }
  }
  return out
}
