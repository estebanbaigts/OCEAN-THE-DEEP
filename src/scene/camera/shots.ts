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
