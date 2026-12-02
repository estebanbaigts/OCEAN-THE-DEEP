import { smoothstep } from '../../core/math'

/** One breathing excursion: rise, breathe at the surface, sound again. */
export const RISE = 13
export const BREATHE = 11
export const DIVE = 18
/** Seconds at the start of the dive during which the flukes are thrown into the air. */
export const FLUKE = 9
const DURATION = RISE + BREATHE + DIVE
const PERIOD = 125
const FIRST = 70
/** Moments, after the start of an excursion, at which the animal blows. */
export const BLOWS = [RISE + 0.6, RISE + 7.2]

/** Start time of the excursion that concerns `time`, honouring a request made by the visitor. */
export function excursionStart(time: number, requested: number | null): number {
  const scheduled = Math.floor((time - FIRST) / PERIOD) * PERIOD + FIRST
  if (requested === null || time < requested) return scheduled
  // A scheduled ascent that began during the requested one is skipped, never joined half way.
  return time < requested + DURATION || scheduled < requested + DURATION ? requested : scheduled
}

/** 0 at cruising depth, 1 with the back out of the water. */
export function surfaceLift(time: number, requested: number | null): number {
  const t = time - excursionStart(time, requested)
  if (t <= 0 || t >= DURATION) return 0
  if (t < RISE) return smoothstep(0, RISE, t)
  if (t < RISE + BREATHE) return 1
  return 1 - smoothstep(RISE + BREATHE + FLUKE * 0.45, DURATION, t)
}

/** 0..1 envelope of the fluke-up dive: head goes down first, so the tail comes out. */
export function flukeUp(time: number, requested: number | null): number {
  const t = (time - excursionStart(time, requested) - RISE - BREATHE) / FLUKE
  return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t) ** 2
}

/**
 * Start time to request so that the whale heads for the air without jumping: the
 * new ascent is entered exactly at the height the animal already has.
 */
export function requestAscent(time: number, requested: number | null): number {
  // shortcut: a request during a dive lets it finish; queue a second ascent if visitors ask for it.
  const start = excursionStart(time, requested)
  if (time - start > RISE + BREATHE && time - start < DURATION) return start
  const lift = surfaceLift(time, requested)
  // Inverse of the smoothstep easing used while rising.
  return time - (0.5 - Math.sin(Math.asin(1 - 2 * lift) / 3)) * RISE
}
