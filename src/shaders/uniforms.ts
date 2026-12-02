import { Vector3 } from 'three'
import { SUN_DIRECTION, world } from '../core/world'

/** Uniform objects shared by reference between every material: update once, applies everywhere. */
export const sharedUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: SUN_DIRECTION },
  uWhalePos: { value: new Vector3().copy(world.whalePosition) },
}
