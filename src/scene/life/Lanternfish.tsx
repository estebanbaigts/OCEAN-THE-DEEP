import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { lampGlsl } from '../../shaders/lamp'
import { midwaterGlsl } from '../../shaders/midwater'
import { sharedUniforms } from '../../shaders/uniforms'
import { ABYSS_FLOOR } from '../whale/deep'
import { createFish } from './FishSchools'

/**
 * Loose shoals: centre above the floor of the dive, radius, fish as a fraction of those about the floor.
 * A `layer` has no height of its own: it keeps the lens company between about 250 and 550 m.
 */
const SHOALS = [
  { centre: [1, -2.5, 0], radius: 6.5, share: 0.6, layer: false },
  { centre: [-4, 5, -3], radius: 11, share: 0.4, layer: false },
  { centre: [2, 0, 3], radius: 14, share: 1.6, layer: true },
]
const SHARES = SHOALS.reduce((sum, s) => sum + s.share, 0)
/** Metres of the layer's repeating slice of water. */
const SLICE = 34

const stationGlsl = /* glsl */ `
${lampGlsl}
${midwaterGlsl}
uniform float uTime;
attribute vec3 aCentre;
attribute vec4 aOrbit; // radius, height, angle, speed
attribute vec3 aTrait; // length, phase, in the layer

vec3 station(float t) {
  float a = aOrbit.z + t * aOrbit.w;
  float r = aOrbit.x + sin(t * 0.31 + aTrait.y * 20.0) * 0.8;
  float y = aOrbit.y + sin(a * 2.0 + t * 0.23 + aTrait.y * 6.0) * 0.5;
  vec3 at = vec3(0.0, -${ABYSS_FLOOR.toFixed(1)}, 0.0) + aCentre + vec3(cos(a) * r, y, sin(a) * r * 0.7);
  // Fish of the layer stay put as the lens sinks past, and come round again from below.
  if (aTrait.z > 0.5) at.y = sliceHeight(y, ${SLICE.toFixed(1)});
  return at;
}

// 1 for a fish that may be seen: those of the layer only mid-water, and not where they come round.
float shown(vec3 at) {
  return aTrait.z < 0.5 ? 1.0 : sliceKeep(at.y, ${SLICE.toFixed(1)});
}

vec3 swim(vec3 local, out vec3 side, out vec3 up, out vec3 forward) {
  vec3 at = station(uTime);
  forward = normalize(station(uTime + 0.2) - at);
  side = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
  up = cross(forward, side);
  float tail = clamp(0.5 - local.z, 0.0, 1.0);
  local.x += sin(uTime * 7.0 + aTrait.y * 6.28 + local.z * 5.0) * 0.12 * tail * tail;
  return at + (side * local.x + up * local.y + forward * local.z) * aTrait.x * step(0.001, shown(at));
}
`

const bodyVertex = /* glsl */ `
${stationGlsl}
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vLamp;
void main() {
  vec3 side, up, forward;
  vWorld = swim(position, side, up, forward);
  vNormalW = side * normal.x + up * normal.y + forward * normal.z;
  vec4 mv = viewMatrix * vec4(vWorld, 1.0);
  vLamp = lampAt(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`

const bodyFragment = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vLamp;
void main() {
  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  float facing = abs(dot(normalize(vNormalW), ray / dist));
  // Dark backs, and a thin silver glint where the lamp meets a flank squarely.
  vec3 color = vec3(0.012, 0.022, 0.034) * vLamp + vec3(0.22, 0.34, 0.45) * pow(facing, 10.0) * vLamp * 0.35 + vec3(0.0002, 0.0012, 0.003);
  gl_FragColor = vec4(color * exp(-dist * 0.05), 1.0);
}
`

const dotVertex = /* glsl */ `
${stationGlsl}
uniform float uPointHeight;
attribute float aSize;
varying vec3 vColor;
void main() {
  vec3 side, up, forward;
  vec3 w = swim(position, side, up, forward);
  vec4 mv = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mv;
  float pixels = aSize * aTrait.x * uPointHeight / max(-mv.z, 0.1);
  gl_PointSize = clamp(pixels * 2.0, 1.5, 20.0);
  float shimmer = 0.75 + 0.25 * sin(uTime * 2.3 + aTrait.y * 50.0 + position.z * 9.0);
  vColor = vec3(0.16, 0.75, 1.0) * 2.0 * shimmer * min(pixels * 1.3, 1.0) * exp(-length(mv.xyz) * 0.055) * step(cameraPosition.y, -150.0) * shown(w);
}
`

const dotFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vColor * max(exp(-r * r * 9.0) - 0.02, 0.0), 1.0);
}
`

/** Light organs of one fish: a row under each flank, one before each eye. x, y, z, size. */
const PHOTOPHORES = [
  ...[0.26, 0.15, 0.04, -0.08, -0.2, -0.3].flatMap((z) => [-1, 1].map((x) => [x * 0.045, -0.115 + Math.max(0, -z) * 0.2, z, 0.028])),
  [-0.055, 0.02, 0.43, 0.045],
  [0.055, 0.02, 0.43, 0.045],
]

/** Small fish that show mostly as moving rows of light. */
export function Lanternfish() {
  const count = Math.round(QUALITY[useExperience((s) => s.quality)].fish * 0.09 * SHARES)
  const [bodies, dots] = useMemo(() => {
    const random = seeded(147)
    const centre = new Float32Array(count * 3)
    const orbit = new Float32Array(count * 4)
    const trait = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      let rank = ((i + 0.5) / count) * SHARES
      const shoal = SHOALS.find((s) => (rank -= s.share) <= 0) ?? SHOALS[0]
      centre.set(shoal.centre, i * 3)
      const radius = shoal.radius * (shoal.layer ? 0.3 + 0.7 * random() : 0.55 + 0.45 * random())
      const height = (random() - 0.5) * (shoal.layer ? SLICE : 3.2)
      orbit.set([radius, height, random() * Math.PI * 2, 0.11 + random() * 0.04], i * 4)
      trait.set([0.32 + random() * 0.22, random(), shoal.layer ? 1 : 0], i * 3)
    }
    const school = () => {
      const g = new InstancedBufferGeometry()
      g.setAttribute('aCentre', new InstancedBufferAttribute(centre, 3))
      g.setAttribute('aOrbit', new InstancedBufferAttribute(orbit, 4))
      g.setAttribute('aTrait', new InstancedBufferAttribute(trait, 3))
      g.instanceCount = count
      return g
    }
    const fish = createFish()
    const body = school()
    body.index = fish.index
    body.setAttribute('position', fish.getAttribute('position'))
    body.setAttribute('normal', fish.getAttribute('normal'))
    const light = school()
    light.setAttribute('position', new BufferAttribute(new Float32Array(PHOTOPHORES.flatMap((p) => p.slice(0, 3))), 3))
    light.setAttribute('aSize', new BufferAttribute(new Float32Array(PHOTOPHORES.map((p) => p[3])), 1))
    return [body, light]
  }, [count])
  const [skin, glow] = useMemo(
    () => [
      new ShaderMaterial({ vertexShader: bodyVertex, fragmentShader: bodyFragment, uniforms: { ...sharedUniforms }, side: DoubleSide }),
      new ShaderMaterial({ vertexShader: dotVertex, fragmentShader: dotFragment, uniforms: { ...sharedUniforms }, transparent: true, depthWrite: false, blending: AdditiveBlending }),
    ],
    [],
  )
  useEffect(() => () => [bodies, dots].forEach((g) => g.dispose()), [bodies, dots])
  useEffect(() => () => [skin, glow].forEach((m) => m.dispose()), [skin, glow])
  return (
    <>
      <mesh geometry={bodies} material={skin} frustumCulled={false} />
      <points geometry={dots} material={glow} frustumCulled={false} />
    </>
  )
}
