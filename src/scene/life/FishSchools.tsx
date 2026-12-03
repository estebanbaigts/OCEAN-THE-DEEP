import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial, Vector3 } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { mediumGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'

const vertexShader = /* glsl */ `
uniform float uTime;
uniform vec3 uAnchor;
uniform vec3 uStretch;
uniform float uLength;
uniform vec4 uWhales[5];
attribute vec4 aOrbit; // radius, height, angle, speed
attribute vec2 aTrait; // size, phase
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vBelly;

vec3 station(float t) {
  float a = aOrbit.z + t * aOrbit.w;
  float wobble = sin(t * 0.6 + aOrbit.z * 5.0) * 0.12 * aOrbit.x;
  float r = aOrbit.x + wobble;
  vec3 p = uAnchor + vec3(cos(a) * r, aOrbit.y + sin(a * 2.0 + t * 0.27 + aTrait.y * 6.0) * 0.9, sin(a) * r) * uStretch;
  // The school opens around a passing animal and closes again behind it.
  for (int i = 0; i < 5; i++) {
    vec3 away = p - uWhales[i].xyz;
    float reach = uWhales[i].w * 0.9 + 2.0;
    float d = length(away);
    if (d < reach) p += away / max(d, 0.01) * (reach - d) * 0.85;
  }
  return p;
}

void main() {
  vec3 at = station(uTime);
  vec3 forward = normalize(station(uTime + 0.15) - at);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
  vec3 up = cross(forward, side);
  vec3 p = position;
  float tail = clamp(0.5 - p.z, 0.0, 1.0);
  p.x += sin(uTime * 8.5 + aTrait.y * 6.28 + p.z * 5.0) * 0.13 * tail * tail;
  float size = uLength * aTrait.x;
  vec3 w = at + (side * p.x + up * p.y + forward * p.z) * size;
  vWorld = w;
  vNormalW = normalize(side * normal.x + up * normal.y + forward * normal.z);
  vBelly = -position.y * 8.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`

const fragmentShader = /* glsl */ `
${mediumGlsl}
uniform vec3 uBack;
uniform vec3 uFlank;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vBelly;
void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 albedo = mix(uBack, uFlank, smoothstep(-0.5, 0.7, vBelly));
  vec3 color = seaLight(albedo, n, v, vWorld, 1.1, 1.0);
  // Silver flanks flash when they catch the light.
  float flash = max(dot(reflect(-v, n), uSunDir), 0.0);
  color += sunAtDepth(-vWorld.y) * pow(flash, 10.0) * 0.9;
  gl_FragColor = vec4(applyWater(color, vWorld, cameraPosition), 1.0);
}
`

/** A fish one unit long: laterally compressed body and a forked tail. */
export function createFish() {
  const along = 8
  const around = 6
  const positions: number[] = []
  const index: number[] = []
  for (let j = 0; j <= along; j++) {
    const s = j / along
    const girth = Math.sin(Math.PI * Math.min(1, s * 0.92 + 0.02)) ** 0.8 * (1 - 0.6 * s)
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2
      positions.push(Math.sin(a) * girth * 0.075, Math.cos(a) * girth * 0.14, 0.5 - s * 0.88)
    }
  }
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i
      const c = a + around + 1
      index.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  const base = positions.length / 3
  positions.push(0, 0, -0.34, 0, 0.17, -0.52, 0, 0, -0.43, 0, -0.17, -0.52)
  index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

interface SchoolSpec {
  seed: number
  share: number
  home: [number, number, number]
  drift: number
  radius: number
  thickness: number
  length: number
  /** Radians per second at the nominal radius. */
  turn: number
  stretch: [number, number, number]
  back: string
  flank: string
}

const SCHOOLS: SchoolSpec[] = [
  // A tight bait ball turning on itself.
  { seed: 3, share: 0.4, home: [66, -19, -40], drift: 12, radius: 7.5, thickness: 8, length: 0.34, turn: 0.42, stretch: [1, 1, 0.8], back: '#16313d', flank: '#aebec2' },
  // A loose ribbon of schooling fish crossing the whales' route.
  { seed: 8, share: 0.25, home: [-60, -29, 52], drift: 16, radius: 17, thickness: 5, length: 0.5, turn: 0.13, stretch: [1.7, 1, 0.45], back: '#12283a', flank: '#8fa9b8' },
  { seed: 12, share: 0.31, home: [8, -13, 92], drift: 10, radius: 11, thickness: 4, length: 0.27, turn: 0.27, stretch: [1.2, 1, 0.8], back: '#28393a', flank: '#b9c2b4' },
  // A few large pelagic hunters circling the whole scene.
  { seed: 21, share: 0.018, home: [0, -33, 0], drift: 4, radius: 74, thickness: 9, length: 1.5, turn: 0.034, stretch: [1, 1, 1], back: '#0a1622', flank: '#8d9aa2' },
  { seed: 34, share: 0.022, home: [-12, -12, -78], drift: 20, radius: 9, thickness: 3, length: 1.15, turn: 0.2, stretch: [1.6, 1, 0.7], back: '#13241f', flank: '#c2b678' },
]

function School({ spec }: { spec: SchoolSpec }) {
  const total = QUALITY[useExperience((s) => s.quality)].fish
  const count = Math.max(4, Math.round(total * spec.share))
  const geometry = useMemo(() => {
    const random = seeded(spec.seed)
    const fish = createFish()
    const g = new InstancedBufferGeometry()
    g.index = fish.index
    g.setAttribute('position', fish.getAttribute('position'))
    g.setAttribute('normal', fish.getAttribute('normal'))
    const orbit = new Float32Array(count * 4)
    const trait = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const radius = spec.radius * (0.35 + 0.65 * Math.sqrt(random()))
      orbit.set([radius, (random() - 0.5) * spec.thickness, random() * Math.PI * 2, spec.turn * (0.85 + random() * 0.3)], i * 4)
      trait.set([0.75 + random() * 0.5, random()], i * 2)
    }
    g.setAttribute('aOrbit', new InstancedBufferAttribute(orbit, 4))
    g.setAttribute('aTrait', new InstancedBufferAttribute(trait, 2))
    g.instanceCount = count
    return g
  }, [count, spec])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          ...sharedUniforms,
          uAnchor: { value: new Vector3() },
          uStretch: { value: new Vector3(...spec.stretch) },
          uLength: { value: spec.length },
          uBack: { value: new Color(spec.back) },
          uFlank: { value: new Color(spec.flank) },
        },
        side: DoubleSide,
      }),
    [spec],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    const t = world.time
    const [x, y, z] = spec.home
    material.uniforms.uAnchor.value.set(
      x + Math.sin(t * 0.021 + spec.seed) * spec.drift,
      y + Math.sin(t * 0.033 + spec.seed * 2) * 2.5,
      z + Math.cos(t * 0.017 + spec.seed) * spec.drift,
    )
  })
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}

/** All motion happens on the GPU: thousands of fish cost the processor nothing. */
export function FishSchools() {
  return (
    <>
      {SCHOOLS.map((spec) => (
        <School key={spec.seed} spec={spec} />
      ))}
    </>
  )
}
