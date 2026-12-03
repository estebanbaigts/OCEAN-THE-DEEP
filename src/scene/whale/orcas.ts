import { Quaternion, Vector3 } from 'three'
import { smoothstep } from '../../core/math'
import { seaHeight } from '../ocean/seaState'
import { sinceArrival } from './deep'
import { createPath, createWhalePose, type WhalePose } from './motion'
import type { PodMember } from './pod'

/*
 * The orca pod. Everything here is staged and a pure function of time: a round of the open sea near
 * the surface, and a cycle of behaviours counted from the arrival in the zone.
 */
const SPEED = 3.2
const DEPTH = -8
export const ORCA_PATH = createPath({ speed: SPEED, flukePeriod: 2.4, radius: 70, waver: 7, depth: DEPTH, rise: [1.2, 0.5] })

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const adult = { en: 'Adult', fr: 'Adulte' }
const member = (id: string, name: PodMember['name'], scale: number, flukePeriod: number): PodMember => ({
  id, name, scale, offset: v(0, 0, 0), flukePeriod, wander: 0.22, youth: 0, surfaces: true,
})

export const ORCAS: PodMember[] = [
  member('matriarch', { en: 'Oldest female', fr: 'Femelle la plus âgée' }, 1, 2.5),
  member('left', adult, 1.08, 2.7),
  member('right', adult, 0.95, 2.35),
  member('juvenile', { en: 'Juvenile', fr: 'Jeune' }, 0.55, 1.6),
  member('outer', adult, 0.9, 2.25),
]
const RIGHT = 2
const JUVENILE = 3
const SPY = 4

/** Seconds of one cycle of behaviours; the shots of the film add up to it. */
export const CYCLE = 110
/** Start of the juvenile's roll over its station, answered by its neighbour, and its length. */
export const PLAY_AT = 12
const PLAY = 8
/** Start of the scheduled run at the surface. */
export const BOUT_AT = 22
const RISE = 7
const ARC = 5.5
const ARCS = 3
const DOWN = 7
/** Seconds each animal lags behind the first on its way up: they never breathe in unison. */
const DELAY = [0, 1.7, 3.1, 0.8, 4.2]
const BOUT = RISE + ARCS * ARC + DOWN + Math.max(...DELAY)
/** Seconds into its arc at which an animal blows. */
const BLOW = 1.7
/** Start of the spy-hop, and the seconds after it at which the head is highest. */
export const SPY_AT = 57
export const SPY_PEAK = 11
/** Seconds of path the spy-hopper gives up while it stands still, then wins back. */
const SPY_LAG = 14

// Stations of each formation (x to the animals' left, y up, z ahead). Everyone keeps its side, so
// that a change of formation never makes two animals cross.
const TIGHT = [v(0, 0, 0), v(3.9, -0.5, -1.8), v(-5.2, -0.7, -2.6), v(-2.3, 0.5, -0.7), v(7.8, -1.3, -5)]
const ABREAST = [v(0, 0, 0), v(4.6, 0, -0.4), v(-5.4, 0, -0.8), v(-2.3, 0.2, -0.6), v(9.6, 0, -1.2)]
const ECHELON = [v(0, 0, 0), v(3.8, 0.1, 3.4), v(-5.6, -0.3, -6), v(-2.4, 0.4, -2.2), v(7.6, 0.2, 6.8)]
const COLUMN = [v(0, 0, 2.5), v(2.6, -1.2, -5), v(-3.6, -1.6, -7.5), v(-2.2, 0.5, 0.8), v(7, -0.4, -10)]
/** Each change: when it starts in the cycle, and the formation it leads to over `CHANGE` seconds. */
const CHANGES: [at: number, to: Vector3[]][] = [[14, ABREAST], [52, ECHELON], [78, COLUMN], [99, TIGHT]]
const CHANGE = 9

const mod = (a: number, b: number) => ((a % b) + b) % b

function formation(index: number, cycle: number, out: Vector3) {
  out.copy(TIGHT[index])
  for (const [at, to] of CHANGES) out.lerp(to[index], smoothstep(at, at + CHANGE, cycle))
  return out
}

/** Seconds since the start of the run at the surface that concerns `time`, or null between two runs. */
export function boutAge(time: number, requested: number | null): number | null {
  const scheduled = time - mod(sinceArrival(time) - BOUT_AT, CYCLE)
  if (requested !== null && time >= requested) {
    if (time - requested < BOUT) return time - requested
    // A scheduled run that the requested one overlapped is skipped, never joined half way.
    if (Math.abs(scheduled - requested) < BOUT) return null
  }
  return time - scheduled < BOUT ? time - scheduled : null
}

/** Start time to request so that the pod comes up: unchanged while a run is under way. */
export const requestRun = (time: number, requested: number | null) => (boutAge(time, requested) === null ? time : requested)

/** 0 at cruising depth, 1 while the animal is porpoising, `u` seconds into its own run. */
const upness = (u: number) => smoothstep(0, RISE, u) * (1 - smoothstep(RISE + ARCS * ARC, RISE + ARCS * ARC + DOWN, u))

/** Height of the body axis about the sea during the run: just under it between two arcs, mostly out at the top of each. */
function arc(u: number, scale: number) {
  const k = (u - RISE) / ARC
  const hop = k > 0 && k < ARCS ? Math.sin(Math.PI * k) ** 2 : 0
  return (-1.9 + 2.25 * hop) * scale
}

/** Time of the animal's latest breath, if its vapour may still hang in the air. */
export function lastBlow(index: number, time: number, requested: number | null): number | null {
  const age = boutAge(time, requested)
  if (age === null) return null
  const u = age - DELAY[index]
  for (let n = ARCS - 1; n >= 0; n--) {
    const since = u - (RISE + n * ARC + BLOW)
    if (since >= 0 && since < 6) return time - since
  }
  return null
}

/** How much of the leading animal is breaking the surface, for its wake. */
export function orcaLift(index: number, time: number, requested: number | null) {
  const age = boutAge(time, requested)
  return age === null ? 0 : upness(age - DELAY[index])
}

const lead = createWhalePose()
const station = new Vector3()
const turn = new Quaternion()
const AXIS_X = new Vector3(1, 0, 0)
const AXIS_Z = new Vector3(0, 0, 1)

export function orcaPose(index: number, time: number, requested: number | null, out: WhalePose): WhalePose {
  const { scale, wander, flukePeriod } = ORCAS[index]
  const cycle = mod(sinceArrival(time), CYCLE)
  const seed = index * 2.39
  formation(index, cycle, station)

  const spying = cycle - SPY_AT
  const lag = index === SPY ? SPY_LAG * (smoothstep(0, 22, spying) - smoothstep(22, 48, spying)) : 0
  const stand = index === SPY ? smoothstep(3, SPY_PEAK - 1, spying) * (1 - smoothstep(SPY_PEAK + 5, 23, spying)) : 0

  // Play: the juvenile rolls right round as it rises over its place; its neighbour turns on its side to it.
  const playing = smoothstep(0, PLAY, cycle - PLAY_AT)
  let roll = 0
  if (index === JUVENILE) {
    roll = Math.PI * 2 * playing
    station.y += 1.1 * (1 - Math.cos(roll))
  } else if (index === RIGHT) {
    roll = -1.2 * Math.sin(Math.PI * playing) ** 2
  }

  ORCA_PATH.pose(time + station.z / SPEED - lag, lead)
  station.x += wander * Math.sin(time * 0.31 + seed)
  station.y += wander * Math.sin(time * 0.47 + seed * 2)
  station.z = wander * Math.sin(time * 0.23 + seed * 3)
  out.position.copy(station).applyQuaternion(lead.heading).add(lead.position)
  out.quaternion.copy(lead.quaternion)
  out.heading.copy(lead.heading)
  out.bend = lead.bend * scale
  out.swimPhase = (time / flukePeriod) * Math.PI * 2 + seed

  let pitch = 0
  const age = boutAge(time, requested)
  const u = age === null ? 0 : age - DELAY[index]
  const up = upness(u)
  const sea = up > 0 || stand > 0 ? seaHeight(out.position.x, out.position.z, time) : 0
  if (up > 0) {
    const relative = (at: number) => DEPTH + (arc(at, scale) - DEPTH) * upness(at)
    // Positive rotation about +x lowers the head.
    pitch = -Math.atan((relative(u + 0.05) - relative(u - 0.05)) / 0.1 / SPEED) * 0.85
    out.position.y += (sea + arc(u, scale) - out.position.y) * up
  }
  if (stand > 0) {
    // Spy-hop: upright, the head clear of the water.
    out.position.y += (sea - 1.2 * scale - out.position.y) * stand
    pitch += (-1.45 - pitch) * stand
  }
  out.quaternion.multiply(turn.setFromAxisAngle(AXIS_X, pitch))
  if (roll) out.quaternion.multiply(turn.setFromAxisAngle(AXIS_Z, roll))
  return out
}
