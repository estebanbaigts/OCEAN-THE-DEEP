import { Quaternion, Vector3 } from 'three'
import { smoothstep } from '../../core/math'
import type { Localised } from '../../i18n/languages'
import { seaHeight } from '../ocean/seaState'
import { createFeeding, feeding } from './feeding'
import { BLUE_MODEL, HUMPBACK_MODEL, SPERM_MODEL, type WhaleModel } from './anatomy'
import { DIVE_SECONDS, diveDepth, diveTime, sinceArrival, SPERM_PATH, SPERM_PITCH } from './deep'
import { BLUE_PATH, createWhalePose, HUMPBACK_PATH, type Path, type WhalePose } from './motion'
import { excursionStart, flukeUp, surfaceLift } from './surfacing'

export interface PodMember {
  id: string
  name: Localised
  /** Fraction of the length of the model. */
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
  /** Whether this animal answers a request to watch a krill lunge. */
  feeds?: boolean
  /** Whether this animal now and then rolls slowly all the way round. */
  rolls?: boolean
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export const POD: PodMember[] = [
  { id: 'mother', name: { en: 'Adult female', fr: 'Femelle adulte' }, scale: 1, offset: v(0, 0, 0), flukePeriod: 7.5, wander: 0, youth: 0, surfaces: false },
  { id: 'calf', name: { en: 'Calf', fr: 'Baleineau' }, scale: 0.37, offset: v(5.6, 2.1, 3.2), flukePeriod: 4.3, wander: 0.8, youth: 1, surfaces: false },
  { id: 'companion', name: { en: 'Adult', fr: 'Adulte' }, scale: 0.93, offset: v(-19, -5, -28), flukePeriod: 7.9, wander: 1.6, youth: 0, surfaces: false, feeds: true },
  { id: 'wanderer', name: { en: 'Adult', fr: 'Adulte' }, scale: 1.04, offset: v(37, 4, -36), flukePeriod: 8.3, wander: 2.2, youth: 0.1, surfaces: true },
  { id: 'juvenile', name: { en: 'Juvenile', fr: 'Jeune' }, scale: 0.56, offset: v(-15, 7, 9), flukePeriod: 5.7, wander: 1.9, youth: 0.55, surfaces: false },
]

const companion = { en: 'Companion', fr: 'Congénère' }

/** All of them are the one juvenile female model, at slightly different sizes. */
export const HUMPBACKS: PodMember[] = [
  { id: 'juvenile-female', name: { en: 'Juvenile female', fr: 'Femelle juvénile' }, scale: 1, offset: v(0, 0, 0), flukePeriod: 5.6, wander: 0, youth: 0, surfaces: false, rolls: true },
  { id: 'escort', name: companion, scale: 1.12, offset: v(-13, 1.5, 4), flukePeriod: 6.1, wander: 0.9, youth: 0, surfaces: false },
  { id: 'follower', name: companion, scale: 0.92, offset: v(11, -5, -15), flukePeriod: 5.3, wander: 1.4, youth: 0, surfaces: false },
  { id: 'breather', name: companion, scale: 1.05, offset: v(-11, 4, -26), flukePeriod: 5.9, wander: 1.6, youth: 0, surfaces: true },
]

/** Only one: down there, the only strong light is the one on the lens. */
export const SPERM_WHALES: PodMember[] = [
  { id: 'sperm', name: { en: 'Diving', fr: 'En plongée' }, scale: 1, offset: v(0, 0, 0), flukePeriod: 6.4, wander: 0, youth: 0, surfaces: false },
]

export const memberIndex = (id: string, members = POD) => Math.max(0, members.findIndex((m) => m.id === id))

/** Seconds of one full roll, between the starts of two rolls, and from arriving to the first. */
export const ROLL_SECONDS = 18
export const ROLL_PERIOD = 46
export const ROLL_FIRST = 5

/** Radians rolled, counted from the arrival in the zone: 0 or a whole turn between two rolls. */
export function slowRoll(since: number): number {
  const t = (since - ROLL_FIRST) % ROLL_PERIOD
  return t <= 0 || t >= ROLL_SECONDS ? 0 : Math.PI * 2 * smoothstep(0, ROLL_SECONDS, t)
}

const station = new Vector3()
const turn = new Quaternion()
const AXIS_X = new Vector3(1, 0, 0)
const AXIS_Z = new Vector3(0, 0, 1)

/** Poses of the animals of a pod. Like the leader's, pure functions of time. */
function createPod(members: PodMember[], path: Path, model: WhaleModel) {
  const lead = createWhalePose()
  const meal = createFeeding()
  return (index: number, time: number, requested: number | null, out: WhalePose, feedRequest: number | null = null): WhalePose => {
    const member = members[index]
    feeding(time, member.feeds ? feedRequest : null, meal)
    // Followers travel the same path, a little ahead or behind, so the group turns together.
    const alongPath = time + (member.offset.z + meal.lag) / path.speed
    path.pose(alongPath, lead)
    const seed = index * 2.39
    station.set(
      member.offset.x + member.wander * Math.sin(time * 0.071 + seed) - meal.aside,
      member.offset.y + member.wander * 0.55 * Math.sin(time * 0.113 + seed * 2) + meal.rise,
      member.wander * 1.4 * Math.sin(time * 0.053 + seed * 3),
    )
    out.position.copy(station).applyQuaternion(lead.heading).add(lead.position)
    out.quaternion.copy(lead.quaternion)
    out.heading.copy(lead.heading)
    out.bend = lead.bend * member.scale
    out.swimPhase = (time / member.flukePeriod) * Math.PI * 2 + seed
    if (meal.pitch || meal.roll) {
      out.quaternion.multiply(turn.setFromAxisAngle(AXIS_X, -meal.pitch))
      // A positive roll about +z turns the belly towards the animal's left, where the lens waits.
      out.quaternion.multiply(turn.setFromAxisAngle(AXIS_Z, meal.roll))
    }

    if (member.surfaces) {
      const lift = surfaceLift(time, requested)
      if (lift > 0) {
        const deep = out.position.y
        const top = seaHeight(out.position.x, out.position.z, time) - model.breathDepth * member.scale
        out.position.y = deep + (top - deep) * lift
        // Never look back past the start of this excursion, into one that a request has replaced.
        const earlier = Math.max(time - 0.5, excursionStart(time, requested))
        const climb = ((surfaceLift(time + 0.5, requested) - surfaceLift(earlier, requested)) * (top - deep)) / path.speed
        const attitude = -Math.max(-0.55, Math.min(0.55, Math.atan(climb * 0.55)))
        // Positive rotation about +x lowers the head and raises the flukes.
        turn.setFromAxisAngle(AXIS_X, attitude + flukeUp(time, requested) * 0.3)
        out.quaternion.multiply(turn)
      }
    }
    if (member.rolls) {
      out.quaternion.multiply(turn.setFromAxisAngle(AXIS_Z, slowRoll(sinceArrival(time))))
    }
    return out
  }
}

export const memberPose = createPod(POD, BLUE_PATH, BLUE_MODEL)
export const humpbackPose = createPod(HUMPBACKS, HUMPBACK_PATH, HUMPBACK_MODEL)
const spermPod = createPod(SPERM_WHALES, SPERM_PATH, SPERM_MODEL)
const nose = new Quaternion()

/** The sperm whale, carried down with the dive and pitched head first while it lasts. */
export function spermPose(index: number, time: number, requested: number | null, out: WhalePose): WhalePose {
  spermPod(index, time, requested, out)
  const dived = diveTime(time)
  out.position.y -= diveDepth(dived)
  // Positive rotation about +x lowers the head.
  out.quaternion.multiply(nose.setFromAxisAngle(AXIS_X, SPERM_PITCH * (1 - smoothstep(DIVE_SECONDS * 0.6, DIVE_SECONDS + 8, dived))))
  return out
}
