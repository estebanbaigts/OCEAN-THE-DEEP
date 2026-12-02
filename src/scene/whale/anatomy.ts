/**
 * External anatomy of an adult blue whale (Balaenoptera musculus), expressed as
 * fractions of total body length. `s` runs from the tip of the rostrum (0) to
 * the fluke notch (1).
 */
export const BODY_LENGTH = 25

interface Station {
  s: number
  /** Half width. */
  w: number
  /** Extent above the body axis. */
  top: number
  /** Extent below the body axis. */
  bottom: number
}

const STATIONS: Station[] = [
  { s: 0.0, w: 0.0015, top: 0.0015, bottom: 0.0025 },
  { s: 0.006, w: 0.0135, top: 0.0065, bottom: 0.0125 },
  { s: 0.02, w: 0.029, top: 0.012, bottom: 0.024 },
  { s: 0.05, w: 0.047, top: 0.0195, bottom: 0.039 },
  { s: 0.1, w: 0.061, top: 0.028, bottom: 0.054 },
  { s: 0.17, w: 0.07, top: 0.043, bottom: 0.067 },
  { s: 0.25, w: 0.0735, top: 0.054, bottom: 0.076 },
  { s: 0.34, w: 0.0755, top: 0.061, bottom: 0.079 },
  { s: 0.45, w: 0.071, top: 0.061, bottom: 0.073 },
  { s: 0.56, w: 0.0595, top: 0.055, bottom: 0.061 },
  { s: 0.67, w: 0.0445, top: 0.047, bottom: 0.047 },
  { s: 0.77, w: 0.029, top: 0.037, bottom: 0.035 },
  { s: 0.86, w: 0.0165, top: 0.026, bottom: 0.0245 },
  { s: 0.925, w: 0.0105, top: 0.0175, bottom: 0.0165 },
  { s: 0.965, w: 0.0095, top: 0.0105, bottom: 0.01 },
  { s: 0.99, w: 0.008, top: 0.0055, bottom: 0.0055 },
  { s: 1.0, w: 0.002, top: 0.002, bottom: 0.002 },
]

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

const bump = (v: number, centre: number, width: number) => Math.exp(-(((v - centre) / width) ** 2))

/** Monotone cubic (Fritsch–Carlson) interpolation: smooth without overshooting the profile. */
function interpolate(key: 'w' | 'top' | 'bottom', s: number): number {
  const n = STATIONS.length
  let i = 0
  while (i < n - 2 && s > STATIONS[i + 1].s) i++
  const slope = (a: number) => (STATIONS[a + 1][key] - STATIONS[a][key]) / (STATIONS[a + 1].s - STATIONS[a].s)
  const tangent = (a: number) => {
    if (a === 0) return slope(0)
    if (a === n - 1) return slope(n - 2)
    const d0 = slope(a - 1)
    const d1 = slope(a)
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1)
  }
  const p0 = STATIONS[i]
  const p1 = STATIONS[i + 1]
  const h = p1.s - p0.s
  const t = clamp01((s - p0.s) / h)
  const t2 = t * t
  const t3 = t2 * t
  return (
    (2 * t3 - 3 * t2 + 1) * p0[key] +
    (t3 - 2 * t2 + t) * h * tangent(i) +
    (-2 * t3 + 3 * t2) * p1[key] +
    (t3 - t2) * h * tangent(i + 1)
  )
}

export interface CrossSection {
  halfWidth: number
  top: number
  bottom: number
}

/** Cross section in metres at body station `s`. */
export function crossSection(s: number): CrossSection {
  return {
    halfWidth: interpolate('w', s) * BODY_LENGTH,
    top: interpolate('top', s) * BODY_LENGTH,
    bottom: interpolate('bottom', s) * BODY_LENGTH,
  }
}

export const MOUTH_END = 0.215
export const EYE = { s: 0.226, y: -0.021 * BODY_LENGTH }

/** Height of the lip line in metres for `s` in [0, MOUTH_END]. */
export function mouthHeight(s: number): number {
  const t = clamp01(s / MOUTH_END)
  // Runs almost level along the rostrum, then dips sharply to the corner under the eye.
  return BODY_LENGTH * (0.0005 + 0.011 * Math.sin(t * Math.PI * 0.72) - 0.031 * t ** 4)
}

/**
 * Point on the skin at station `s` and angle `theta` (0 = dorsal midline,
 * PI = ventral midline). Returns local coordinates: +x left flank, +y up, +z towards the head.
 */
export function skinPoint(s: number, theta: number): [number, number, number] {
  const { halfWidth, top, bottom } = crossSection(s)
  const sin = Math.sin(theta)
  const cos = Math.cos(theta)
  // The rostrum is broad and flat on top; the rest of the body is closer to elliptical.
  const exponent = cos > 0 ? 2 + 0.75 * (1 - smoothstep(0.12, 0.34, s)) : 2.15
  const shape = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / exponent)
  let x = halfWidth * shape(sin)
  let y = (cos >= 0 ? top : bottom) * shape(cos)

  // Median ridge of the rostrum and the splash guard in front of the blowholes.
  const dorsal = bump(Math.atan2(sin, cos), 0, 0.13)
  y += dorsal * BODY_LENGTH * (0.0028 * smoothstep(0.01, 0.06, s) * (1 - smoothstep(0.15, 0.2, s)))
  y += bump(Math.atan2(sin, cos), 0, 0.28) * BODY_LENGTH * 0.0075 * bump(s, 0.178, 0.017)

  // Lower jaw sits proud of the upper jaw, separated by the lip crease.
  if (s < MOUTH_END + 0.02) {
    const d = (y - mouthHeight(s)) / BODY_LENGTH
    const fade = 1 - smoothstep(MOUTH_END - 0.01, MOUTH_END + 0.02, s)
    const jaw = (d < 0 ? 0.04 * Math.exp(-((d + 0.012) ** 2) / 0.00022) : 0) - 0.06 * bump(d, 0, 0.0028)
    x *= 1 + jaw * fade
  }

  // Eye bulge.
  const eyeDistance = Math.hypot((s - EYE.s) * BODY_LENGTH, y - EYE.y)
  x *= 1 + 0.035 * bump(eyeDistance, 0, 0.34) - 0.018 * bump(eyeDistance, 0.36, 0.1)

  return [x, y, BODY_LENGTH * (0.5 - s)]
}
