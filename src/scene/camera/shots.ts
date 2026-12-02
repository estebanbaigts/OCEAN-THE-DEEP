import { Vector3 } from 'three'

export interface Shot {
  name: string
  duration: number
  /** Camera and target in the whale's heading frame (+z towards the head, +x its left). */
  from: Vector3
  to: Vector3
  lookFrom: Vector3
  lookTo: Vector3
  fov: number
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export const SHOTS: Shot[] = [
  { name: 'profile', duration: 17, from: v(29, -2, 12), to: v(24, -0.5, -3), lookFrom: v(0, -0.5, 2), lookTo: v(0, 0, 0), fov: 44 },
  { name: 'approach', duration: 15, from: v(10, -3.5, 30), to: v(9.5, -1.5, 20), lookFrom: v(0, -0.5, 7), lookTo: v(0.5, -0.5, 5), fov: 42 },
  { name: 'beneath', duration: 16, from: v(9, -13, 11), to: v(-1, -11.5, -7), lookFrom: v(0, 0, 2), lookTo: v(0, 0, -2), fov: 54 },
  { name: 'eye', duration: 14, from: v(11, -1.2, 11.5), to: v(8.2, -0.9, 7.6), lookFrom: v(1.2, -0.5, 6.4), lookTo: v(1.7, -0.5, 5.6), fov: 38 },
  { name: 'flukes', duration: 15, from: v(-13, 4.5, -27), to: v(-9, 2, -20), lookFrom: v(0, -0.4, -7), lookTo: v(0, 0, -8), fov: 44 },
  { name: 'immensity', duration: 18, from: v(24, 13, -26), to: v(38, 11, 4), lookFrom: v(0, -1, 2), lookTo: v(0, -1, 0), fov: 46 },
]
