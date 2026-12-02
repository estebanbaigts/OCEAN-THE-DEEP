import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from 'three'
import { audio } from '../../audio/AudioEngine'
import { seeded } from '../../core/random'
import { world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import { BLOWHOLE } from '../whale/anatomy'
import { createWhalePose } from '../whale/motion'
import { memberPose, POD } from '../whale/pod'
import { BLOWS, excursionStart } from '../whale/surfacing'

const COUNT = 900

const vertexShader = /* glsl */ `
uniform vec3 uOrigin;
uniform float uAge;
uniform float uPointHeight;
attribute vec4 aSeed;
varying float vAlpha;

void main() {
  float age = uAge - aSeed.w * 0.75;
  float drag = 1.35;
  float reach = (1.0 - exp(-drag * max(age, 0.0))) / drag;
  // A narrow jet at the base that billows into a ragged crown.
  float lift = aSeed.y;
  vec3 velocity = vec3((aSeed.x - 0.5) * (1.2 + 5.5 * lift), 2.5 + lift * 13.5, (aSeed.z - 0.5) * (1.2 + 5.5 * lift));
  vec3 p = uOrigin + velocity * reach + vec3(1.5, -0.55 * age, 0.9) * max(age, 0.0);
  // Turbulence tears the cloud apart as it drifts.
  p += vec3(sin(aSeed.z * 41.0 + p.y * 1.3), sin(aSeed.x * 29.0 + age * 2.1) * 0.5, cos(aSeed.w * 37.0 + p.y * 1.7)) * 0.55 * max(age, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = 0.12 + max(age, 0.0) * 0.62 * (0.3 + aSeed.x * aSeed.x * 1.4);
  gl_PointSize = clamp(size * uPointHeight / max(-mv.z, 0.5), 1.0, 160.0);
  vAlpha = step(0.0, age) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(1.2, 4.2, age)) * step(0.0, p.y) * step(0.0, cameraPosition.y);
}
`

const fragmentShader = /* glsl */ `
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float soft = exp(-r * r * 3.2) * (1.0 - smoothstep(0.8, 1.0, r));
  gl_FragColor = vec4(vec3(0.86, 0.89, 0.93), soft * vAlpha * 0.075);
}
`

/** The column of vapour thrown up when a whale reaches the air. */
export function Blow() {
  const index = useMemo(() => POD.findIndex((m) => m.surfaces), [])
  const pose = useMemo(createWhalePose, [])
  const played = useRef('')
  const geometry = useMemo(() => {
    const random = seeded(91)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3))
    g.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: COUNT * 4 }, () => random()), 4))
    return g
  }, [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms, uOrigin: { value: new Vector3() }, uAge: { value: 100 } },
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame(({ camera }) => {
    const u = material.uniforms
    const start = excursionStart(world.time, world.surfaceRequest)
    const since = world.time - start
    const blow = [...BLOWS].reverse().find((b) => since >= b && since < b + 6)
    u.uAge.value = blow === undefined ? 100 : since - blow
    if (blow === undefined) return
    memberPose(index, start + blow, world.surfaceRequest, pose)
    const scale = POD[index].scale
    u.uOrigin.value.set(0, BLOWHOLE.y * scale, BLOWHOLE.z * scale).applyQuaternion(pose.quaternion).add(pose.position)
    u.uOrigin.value.y = Math.max(u.uOrigin.value.y, 0.15)
    const key = `${start}:${blow}`
    if (played.current !== key && since - blow < 0.4) {
      played.current = key
      audio.blow(camera.position.distanceTo(u.uOrigin.value))
    }
  })

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={20} />
}
