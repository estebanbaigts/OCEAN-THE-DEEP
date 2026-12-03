import { smoothstep } from '../../core/math'

/*
 * One krill lunge, as a pure function of time. `u` is in seconds from the moment
 * the mouth starts to open. Mouth timing and speeds follow tag data for blue
 * whales (Cade et al., Current Biology, 2016): open to closed 4.9 s, widest after
 * 1.6 s, about 3.9 m/s at the start and 1.1 m/s while filtering. Gape (about
 * 80 degrees) and a purge of about a minute: Goldbogen et al.
 */

/** Seconds of approach between the request and the opening of the mouth. */
export const LEAD = 8
export const CLOSED = 4.9
export const END = 110
/** Until then the lunge has something to show and to narrate. */
export const TOLD = 45

export interface Feeding {
  u: number
  /** 0 closed, 1 widest gape. */
  gape: number
  /** 0..1 travel of the filling wave from the chin to the belly. */
  wave: number
  /** 1 pouch full, 0 once the water has been strained out. */
  amount: number
  /** Radians of roll and of nose-up pitch. */
  roll: number
  pitch: number
  /** Metres climbed, gained along the path, and stepped aside from the pod. */
  rise: number
  lag: number
  aside: number
  /** 0..1 slowing of the fluke beat while straining. */
  calm: number
  /** 0..1 weight of the close framing on the head. */
  frame: number
}

export const createFeeding = (): Feeding => ({ u: 0, gape: 0, wave: 0, amount: 0, roll: 0, pitch: 0, rise: 0, lag: 0, aside: 0, calm: 0, frame: 0 })

// [u, metres ahead of the cruising station, metres per second faster than cruise]. The station
// already moves at up to 3.5 m/s on the outside of a turn, hence the modest surge.
const LAG = [
  [-LEAD, 0, 0],
  [0, 3, 0.4],
  [1.6, 3.3, 0],
  [CLOSED, 1.5, -1.1],
  [10, -4, -1.1],
  [20, -13, -0.7],
  [60, -18, 0],
  [END, 0, 0],
]

function lagAt(u: number) {
  const i = LAG.findIndex((k) => u < k[0])
  if (i <= 0) return 0
  const [t0, p0, m0] = LAG[i - 1]
  const [t1, p1, m1] = LAG[i]
  const d = t1 - t0
  const s = (u - t0) / d
  const s2 = s * s
  const s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * d * m0 + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * d * m1
}

const running = (time: number, requested: number | null): requested is number =>
  requested !== null && time >= requested && time < requested + LEAD + END

/** A request made while a lunge is under way is ignored. */
export const requestFeed = (time: number, requested: number | null) => (running(time, requested) ? requested : time)

export function feeding(time: number, requested: number | null, out: Feeding): Feeding {
  if (!running(time, requested)) return Object.assign(out, createFeeding())
  const u = time - requested - LEAD
  const S = (a: number, b: number) => smoothstep(a, b, u)
  out.u = u
  out.gape = S(0, 1.6) * (1 - S(2.6, CLOSED))
  out.wave = S(0.5, CLOSED)
  out.amount = 1 - S(CLOSED, 60)
  // Roll and climb are staging choices, kept modest so the gape reads from the side.
  out.roll = 0.3 * S(-5, 1) * (1 - S(CLOSED, 17))
  out.pitch = 0.35 * S(-LEAD, -1) * (1 - S(2, 10))
  out.rise = 7 * S(-LEAD, 4) * (1 - S(15, 100))
  out.lag = lagAt(u)
  out.aside = 8 * S(-LEAD, 3) * (1 - S(25, 100))
  out.calm = S(2, 7) * (1 - S(45, 62))
  out.frame = S(-LEAD, -2) * (1 - S(13, 26))
  return out
}
