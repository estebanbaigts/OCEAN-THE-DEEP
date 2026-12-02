import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, ShaderMaterial, Vector3 } from 'three'
import { audio } from '../../audio/AudioEngine'
import { seeded } from '../../core/random'
import { world } from '../../core/world'
import { oceanGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { BODY_LENGTH, crossSection } from '../whale/anatomy'
import { createWhalePose, whalePose } from '../whale/motion'

const COUNT = 420
const LIFETIME = 9
/** Seconds between underwater exhalations. */
export const EXHALE_PERIOD = 34
const BLOWHOLE_S = 0.19

const vertexShader = /* glsl */ `
uniform float uPixelRatio;
uniform float uViewHeight;
attribute vec2 aData; // radius, opacity
varying float vAlpha;
varying vec3 vWorld;
void main() {
  vec4 w = vec4(position, 1.0);
  vWorld = w.xyz;
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aData.x * 2.0 * uViewHeight * uPixelRatio / max(-mv.z, 0.2), 0.0, 90.0);
  vAlpha = aData.y;
}
`

const fragmentShader = /* glsl */ `
${oceanGlsl}
varying float vAlpha;
varying vec3 vWorld;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0 || vAlpha <= 0.0) discard;
  float rim = smoothstep(0.55, 0.96, r) * (1.0 - smoothstep(0.96, 1.0, r));
  float glint = 1.0 - smoothstep(0.0, 0.3, length(c - vec2(0.28, -0.36)));
  float lit = mix(0.35, 1.0, 0.5 - 0.5 * c.y);
  vec3 color = vec3(0.55, 0.85, 0.92) * (rim * lit + 0.1) + vec3(1.4) * glint;
  color *= sunAtDepth(-vWorld.y);
  color = applyWater(color, vWorld, cameraPosition);
  float alpha = clamp(rim * 0.85 + glint + 0.12, 0.0, 1.0) * vAlpha;
  gl_FragColor = vec4(color, alpha);
}
`

/** Air released from the blowholes, rising and expanding towards the surface. */
export function Bubbles() {
  const pose = useMemo(createWhalePose, [])
  const lastBurst = useRef(-1)
  const { geometry, births, origins, seeds } = useMemo(() => {
    const random = seeded(29)
    const geometry = new BufferGeometry()
    const position = new BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(DynamicDrawUsage)
    const data = new BufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(DynamicDrawUsage)
    geometry.setAttribute('position', position)
    geometry.setAttribute('aData', data)
    return {
      geometry,
      births: new Float32Array(COUNT),
      origins: new Float32Array(COUNT * 3),
      seeds: Float32Array.from({ length: COUNT * 4 }, () => random()),
    }
  }, [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms, uPixelRatio: { value: 1 }, uViewHeight: { value: 800 } },
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  const emitter = useMemo(() => new Vector3(), [])

  useFrame(({ gl, size }) => {
    material.uniforms.uPixelRatio.value = gl.getPixelRatio()
    material.uniforms.uViewHeight.value = size.height
    const t = world.time
    const offset = 12
    const burst = Math.floor((t - offset) / EXHALE_PERIOD)
    const burstStart = burst * EXHALE_PERIOD + offset

    if (burst !== lastBurst.current) {
      lastBurst.current = burst
      for (let i = 0; i < COUNT; i++) {
        const birth = burstStart + seeds[i * 4] ** 1.6 * 3.2
        births[i] = birth
        whalePose(birth, pose)
        emitter.set(
          (seeds[i * 4 + 1] - 0.5) * 0.7,
          crossSection(BLOWHOLE_S).top + 0.25,
          BODY_LENGTH * (0.5 - BLOWHOLE_S) + (seeds[i * 4 + 2] - 0.5) * 0.7,
        )
        emitter.applyQuaternion(pose.quaternion).add(pose.position)
        emitter.toArray(origins, i * 3)
      }
      if (t - burstStart < 1) audio.bubbles(emitter)
    }

    const position = geometry.getAttribute('position') as BufferAttribute
    const data = geometry.getAttribute('aData') as BufferAttribute
    for (let i = 0; i < COUNT; i++) {
      const age = t - births[i]
      if (age < 0 || age > LIFETIME) {
        data.setXY(i, 0, 0)
        continue
      }
      const s0 = seeds[i * 4 + 1]
      const s1 = seeds[i * 4 + 2]
      const big = seeds[i * 4 + 3]
      const radius = (0.018 + 0.16 * big ** 6) * (1 + age * 0.07)
      const rise = age * (0.75 + 2.3 * Math.sqrt(radius))
      const spread = 0.12 + age * 0.17
      const y = origins[i * 3 + 1] + rise
      position.setXYZ(
        i,
        origins[i * 3] + Math.sin(age * 3.1 + s0 * 20) * spread * (0.3 + s1),
        y,
        origins[i * 3 + 2] + Math.cos(age * 2.7 + s1 * 20) * spread * (0.3 + s0),
      )
      const fade = Math.min(1, age * 5) * Math.min(1, (LIFETIME - age) / 3)
      data.setXY(i, radius, y < -0.1 ? fade : 0)
    }
    position.needsUpdate = true
    data.needsUpdate = true
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
