import { useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo } from 'react'
import { HalfFloatType, PerspectiveCamera } from 'three'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { LightShaftsEffect } from './LightShafts'

/** Film finish: volumetric light, soft bloom, ACES tone mapping, vignette and grain. */
export function PostProcessing() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const quality = useExperience((s) => s.quality)
  const shafts = useMemo(() => new LightShaftsEffect(camera, QUALITY[quality].shaftSteps), [camera, quality])
  useEffect(() => () => shafts.dispose(), [shafts])

  return (
    <EffectComposer multisampling={quality === 'low' ? 0 : 4} frameBufferType={HalfFloatType}>
      <primitive object={shafts} />
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.62} luminanceSmoothing={0.3} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.26} darkness={0.68} />
      <Noise premultiply blendFunction={BlendFunction.ADD} opacity={0.32} />
    </EffectComposer>
  )
}
