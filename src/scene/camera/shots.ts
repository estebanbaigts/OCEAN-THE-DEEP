import { Vector3 } from 'three'

export interface Shot {
  name: string
  /** Animal of the pod the shot is framed on. */
  subject: string
  duration: number
  /** Camera and target in the subject's heading frame (+z towards the head, +x its left). */
  from: Vector3
  to: Vector3
  lookFrom: Vector3
  lookTo: Vector3
  fov: number
  /** Filmed from above the sea: the heights of `from`, `to` and the looks are then metres above it. */
  air?: boolean
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export const SHOTS: Shot[] = [
  { name: 'profile', subject: 'mother', duration: 17, from: v(31, -2, 14), to: v(27, -0.5, -3), lookFrom: v(0, 0, 2), lookTo: v(0, 0.4, 0), fov: 44 },
  { name: 'approach', subject: 'mother', duration: 15, from: v(11, -4, 33), to: v(11, -2, 22), lookFrom: v(1, 0, 7), lookTo: v(1.5, 0, 5), fov: 44 },
  { name: 'calf', subject: 'calf', duration: 15, from: v(11, -1.5, 9), to: v(8.5, 1.2, -2), lookFrom: v(-1, -0.4, 1), lookTo: v(-1.4, -0.6, 0), fov: 44 },
  { name: 'beneath', subject: 'mother', duration: 16, from: v(10, -14, 12), to: v(-1, -12.5, -7), lookFrom: v(1, 0, 2), lookTo: v(1, 0, -2), fov: 56 },
  { name: 'eye', subject: 'mother', duration: 13, from: v(10.5, 0.2, 12.5), to: v(7.6, 0.1, 8.4), lookFrom: v(1.2, 0, 7), lookTo: v(1.5, 0.1, 6.4), fov: 38 },
  { name: 'flukes', subject: 'mother', duration: 15, from: v(-11, 4.5, -29), to: v(-6, 2, -22), lookFrom: v(1, -0.2, -7), lookTo: v(1, 0, -8), fov: 46 },
  { name: 'family', subject: 'mother', duration: 18, from: v(33, 8, 30), to: v(39, 11, 2), lookFrom: v(-1, 0, 2), lookTo: v(-3, 0, -4), fov: 54 },
  { name: 'immensity', subject: 'mother', duration: 18, from: v(24, 15, -30), to: v(40, 12, -2), lookFrom: v(0, -1, 2), lookTo: v(0, -1, 0), fov: 48 },
]

/** Humpbacks: a 10 m animal whose flippers reach almost 4 m from its axis. */
export const GIANTS_SHOTS: Shot[] = [
  { name: 'roll', subject: 'juvenile-female', duration: 23, from: v(10.5, -1.5, 7), to: v(8.8, 0.6, -0.5), lookFrom: v(0, 0, 0.8), lookTo: v(0, 0, 0.3), fov: 48 },
  { name: 'eye', subject: 'escort', duration: 13, from: v(6.4, 0.5, 8.6), to: v(4.6, 0.35, 5.4), lookFrom: v(0.7, 0, 3.2), lookTo: v(0.9, 0.2, 2.8), fov: 40 },
  { name: 'above', subject: 'escort', duration: 15, from: v(-7, 9, 8), to: v(-9, 10, -4), lookFrom: v(0, 0, 0.5), lookTo: v(0, -0.5, 0), fov: 48 },
  { name: 'approach', subject: 'follower', duration: 14, from: v(7, -1.5, 16), to: v(6.5, -0.5, 9), lookFrom: v(0, 0, 2.5), lookTo: v(0.5, 0, 1.5), fov: 44 },
  { name: 'beneath', subject: 'juvenile-female', duration: 17, from: v(6, -9, 8), to: v(-1.5, -8.5, -4), lookFrom: v(0, 0, 1), lookTo: v(0, 0, -0.5), fov: 56 },
  { name: 'company', subject: 'juvenile-female', duration: 17, from: v(18, 3, 17), to: v(23, 5, 1), lookFrom: v(-2, 0, -2), lookTo: v(-3, 0, -6), fov: 54 },
  { name: 'flukes', subject: 'escort', duration: 15, from: v(5.5, 3, -12.5), to: v(3.2, 2, -10.5), lookFrom: v(0, 0.2, -3.8), lookTo: v(0, 0.2, -4.2), fov: 48 },
  { name: 'turn', subject: 'juvenile-female', duration: 18, from: v(9, 4.5, -12), to: v(14, 1, 2), lookFrom: v(0, 0, 0), lookTo: v(0, 0, 0.5), fov: 48 },
]

/** The Abyss: slow turns through the dark about the point of the dive (no subject), and a 15 m sperm whale met there. */
export const ABYSS_SHOTS: Shot[] = [
  { name: 'dive', subject: '', duration: 14, from: v(13, 2, 8), to: v(12, 1, -3), lookFrom: v(0, -1, 0), lookTo: v(0, -0.5, 0), fov: 50 },
  { name: 'emergence', subject: 'sperm', duration: 22, from: v(12, -4, 35), to: v(6, -4.5, 11), lookFrom: v(0, -1, 4), lookTo: v(0.3, -1.8, 3.8), fov: 44 },
  { name: 'descent', subject: 'sperm', duration: 18, from: v(19, 1, 6), to: v(17, 3, -5), lookFrom: v(0, -0.3, 0.5), lookTo: v(0, -0.3, -0.5), fov: 48 },
  { name: 'glow', subject: '', duration: 15, from: v(-12, 1, -7), to: v(-10, 0, 3), lookFrom: v(0, 0, 0), lookTo: v(0, 0, 1), fov: 48 },
  { name: 'head', subject: 'sperm', duration: 16, from: v(10, 0.5, 12), to: v(6.5, -0.2, 6.5), lookFrom: v(0.5, -0.2, 4.2), lookTo: v(0.9, -0.2, 3.8), fov: 44 },
  { name: 'jelly', subject: '', duration: 15, from: v(10, -0.5, 7.5), to: v(8, -1, 5), lookFrom: v(1.5, -0.8, 1.5), lookTo: v(2.5, -1.3, 2), fov: 46 },
  { name: 'beneath', subject: 'sperm', duration: 17, from: v(6, -10, 9), to: v(-3, -9, -5), lookFrom: v(0, 0, 1.5), lookTo: v(0, 0, -0.5), fov: 56 },
  { name: 'colony', subject: '', duration: 15, from: v(9, 4, 14), to: v(14, 2, 6), lookFrom: v(-1, 0.5, 0), lookTo: v(-1, 0.5, 0), fov: 50 },
  { name: 'flukes', subject: 'sperm', duration: 16, from: v(-8, 3, -18), to: v(-5, 1.5, -14), lookFrom: v(0, -0.5, -5), lookTo: v(0, -0.5, -5.5), fov: 48 },
]

/** Orcas, 3.5 to 6.5 m long, close to the surface. The durations follow the pod's cycle of behaviours. */
export const ORCA_SHOTS: Shot[] = [
  { name: 'pod', subject: 'matriarch', duration: 11, from: v(12, 0.5, 11), to: v(10.5, 1, 5), lookFrom: v(0, 0, -1), lookTo: v(0, 0, -1.5), fov: 48 },
  { name: 'play', subject: 'matriarch', duration: 11, from: v(-11, 1.5, 7), to: v(-10, 2.2, 2), lookFrom: v(-3, 1, -1), lookTo: v(-3, 1, -1.5), fov: 46 },
  { name: 'rise', subject: 'matriarch', duration: 9, from: v(7, -5, 12), to: v(8, -5, 7), lookFrom: v(1, 0, 0), lookTo: v(1, 0.5, -1), fov: 56 },
  { name: 'porpoise', subject: 'matriarch', duration: 10, from: v(-16, 2.4, 9), to: v(-14, 2, 3), lookFrom: v(0, 0.2, -0.5), lookTo: v(0, 0.3, -0.5), fov: 44, air: true },
  { name: 'breath', subject: 'matriarch', duration: 6, from: v(11, 2.8, 15), to: v(13, 2.5, 11), lookFrom: v(0.8, 0.2, -1), lookTo: v(0.8, 0, -1), fov: 44, air: true },
  { name: 'echelon', subject: 'matriarch', duration: 14, from: v(12, 4, 13), to: v(9, 6, 5), lookFrom: v(1, 0, 0), lookTo: v(1, 0, -1), fov: 54 },
  { name: 'spy-hop', subject: 'outer', duration: 17, from: v(8, 1.7, 7), to: v(6, 1.4, 4), lookFrom: v(0, 0.3, 0.8), lookTo: v(0, 0.4, 0.6), fov: 38, air: true },
  { name: 'beneath', subject: 'matriarch', duration: 14, from: v(5, -8, 7), to: v(-2, -8, -3), lookFrom: v(0, 0, 0), lookTo: v(0, 0, -2), fov: 58 },
  { name: 'family', subject: 'matriarch', duration: 18, from: v(-17, 2, 14), to: v(-19, 4, 0), lookFrom: v(0, 0, -2), lookTo: v(1, 0, -3), fov: 50 },
]
