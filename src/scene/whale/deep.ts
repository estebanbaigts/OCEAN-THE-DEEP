import { smoothstep } from '../../core/math'
import { world } from '../../core/world'
import { tracePath } from './motion'

/** Depths in metres at which the dive into the Abyss starts and ends, and the seconds it takes. */
export const ABYSS_TOP = 180
export const ABYSS_FLOOR = 700
export const DIVE_SECONDS = 55

export const diveDepth = (seconds: number) => ABYSS_TOP + (ABYSS_FLOOR - ABYSS_TOP) * smoothstep(0, DIVE_SECONDS, seconds)

/** Seconds since arriving in a zone. Reduced motion leaves no arrival time: the clock alone then sets the rhythm. */
export const sinceArrival = (time: number) => (Number.isFinite(world.arrivedAt) ? time - world.arrivedAt : time)
/** The same for the dive, which reduced motion skips to its end. */
export const diveTime = (time: number) => (Number.isFinite(world.arrivedAt) ? time - world.arrivedAt : Infinity)

/*
 * The sperm whale's round, all of it staged: a wide circle beside the axis of the dive. Far out it
 * is lost in the dark; it comes nearest `NEAREST` seconds after the arrival, then once per lap.
 */
const SPEED = 1.8
const RADIUS = 24
const CENTRE = { x: 41, z: 16 }
const NEAREST = 28
/** Radians head down while it dives. */
export const SPERM_PITCH = 0.42

/** Position about the axis of the dive; the height is above the depth of the lens. */
export const SPERM_PATH = tracePath(
  (time, target) => {
    const since = sinceArrival(time)
    const angle = Math.atan2(-CENTRE.z, -CENTRE.x) + ((since - NEAREST) * SPEED) / RADIUS
    // It comes from above and sinks past the lens, then holds a little over it.
    const height = 3 + 6 * (1 - smoothstep(8, DIVE_SECONDS, diveTime(time))) + 1.2 * Math.sin(since * 0.09)
    return target.set(CENTRE.x + RADIUS * Math.cos(angle), height, CENTRE.z + RADIUS * Math.sin(angle))
  },
  SPEED,
  6.4,
)
