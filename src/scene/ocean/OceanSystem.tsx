import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { MathUtils } from 'three'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import { OceanSimulation } from './OceanSimulation'
import { bakeSky } from './skyBake'

/** Runs the sea once per frame, before anything is drawn with it. */
export function OceanSystem() {
  const gl = useThree((s) => s.gl)
  const quality = useExperience((s) => s.quality)
  const simulation = useMemo(() => new OceanSimulation(gl, QUALITY[quality]), [gl, quality])
  useEffect(() => () => simulation.dispose(), [simulation])
  useEffect(() => {
    const clear = bakeSky(gl, false)
    const grey = bakeSky(gl, true)
    sharedUniforms.uSkyMap.value = clear.texture
    sharedUniforms.uOvercastMap.value = grey.texture
    return () => {
      clear.dispose()
      grey.dispose()
    }
  }, [gl])
  useFrame((_, delta) => {
    // Clouds take a few seconds to close or to part.
    const target = useExperience.getState().weather === 'sunny' ? 1 : 0
    sharedUniforms.uSunshine.value = MathUtils.damp(sharedUniforms.uSunshine.value, target, 0.75, delta)
    simulation.update(world.time, Math.min(delta, 0.05))
  }, -1.5)
  return null
}
