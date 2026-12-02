import { useFrame } from '@react-three/fiber'
import { devParams } from '../core/devParams'
import { useExperience } from '../core/store'
import { world } from '../core/world'
import { INTRO_DURATION, INTRO_START_TIME } from '../narrative/timing'
import { sharedUniforms } from '../shaders/uniforms'

/** Advances the single simulation clock before any other system reads it. */
export function Clock() {
  useFrame((_, delta) => {
    // While the opening film plays, its timeline is the clock: the whale stays in step on slow machines.
    const filming = useExperience.getState().phase === 'intro' && world.intro < 1 && devParams.intro === undefined
    if (filming) world.time = INTRO_START_TIME + world.intro * INTRO_DURATION
    else if (!devParams.freeze) world.time += Math.min(delta, 1 / 20)
    sharedUniforms.uTime.value = world.time
  }, -2)
  return null
}
