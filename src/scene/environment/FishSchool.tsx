import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, ShaderMaterial, Vector3 } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { oceanGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'

const vertexShader = /* glsl */ `
uniform float uTime;
attribute float aPhase;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vBelly;
void main() {
  vec3 p = position;
  float tail = clamp(0.5 - p.z, 0.0, 1.0);
  p.x += sin(uTime * 9.0 + aPhase * 6.28 + p.z * 5.0) * 0.12 * tail * tail;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vBelly = -position.y * 8.0;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const fragmentShader = /* glsl */ `
${oceanGlsl}
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vBelly;
void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 albedo = mix(vec3(0.035, 0.09, 0.12), vec3(0.42, 0.5, 0.52), smoothstep(-0.5, 0.7, vBelly));
  vec3 color = underwaterLight(albedo, n, v, vWorld, 1.1, 1.0);
  // Silver flanks flash when they catch the light.
  color += sunAtDepth(-vWorld.y) * pow(max(dot(reflect(-v, n), uSunDir), 0.0), 10.0) * 0.8;
  gl_FragColor = vec4(applyWater(color, vWorld, cameraPosition), 1.0);
}
`

/** A slender fish one unit long: laterally compressed body and a forked tail. */
function createFishGeometry() {
  const along = 12
  const around = 8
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

interface Fish {
  radius: number
  height: number
  angle: number
  speed: number
  size: number
}

interface SchoolProps {
  seed: number
  share: number
  centre: [number, number, number]
  radius: number
}

function School({ seed, share, centre, radius }: SchoolProps) {
  const total = QUALITY[useExperience((s) => s.quality)].fish
  const count = Math.round(total * share)
  const mesh = useRef<InstancedMesh>(null)
  const { geometry, fish } = useMemo(() => {
    const random = seeded(seed)
    const geometry = createFishGeometry()
    const phases = new Float32Array(count)
    const fish: Fish[] = Array.from({ length: count }, (_, i) => {
      phases[i] = random()
      return {
        radius: radius * (0.35 + 0.65 * Math.sqrt(random())),
        height: (random() - 0.5) * radius * 0.75,
        angle: random() * Math.PI * 2,
        speed: 0.8 + random() * 0.35,
        size: 0.32 + random() * 0.24,
      }
    })
    geometry.setAttribute('aPhase', new InstancedBufferAttribute(phases, 1))
    return { geometry, fish }
  }, [count, radius, seed])
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...sharedUniforms }, side: DoubleSide }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  const tools = useMemo(() => ({ dummy: new Object3D(), next: new Vector3(), matrix: new Matrix4() }), [])
  const home = useMemo(() => new Vector3(...centre), [centre])
  const anchor = useMemo(() => new Vector3(), [])
  const away = useMemo(() => new Vector3(), [])

  useFrame(() => {
    const instanced = mesh.current
    if (!instanced) return
    instanced.instanceMatrix.setUsage(DynamicDrawUsage)
    const t = world.time
    anchor.set(Math.sin(t * 0.021 + seed) * 14, Math.sin(t * 0.033 + seed * 2) * 3, Math.cos(t * 0.017 + seed) * 14).add(home)
    const place = (f: Fish, time: number, target: Vector3) => {
      const a = f.angle + (time * f.speed * 2.1) / f.radius
      const wobble = Math.sin(time * 0.6 + f.angle * 5) * 0.8
      target.set(
        anchor.x + Math.cos(a) * (f.radius + wobble),
        anchor.y + f.height + Math.sin(a * 2 + time * 0.27) * 1.3,
        anchor.z + Math.sin(a) * (f.radius + wobble) * 0.62,
      )
      // The school opens around the whale and closes again behind it.
      away.subVectors(target, world.whalePosition)
      const d = Math.hypot(away.x, away.y, away.z * 0.6)
      if (d < 14) target.addScaledVector(away.normalize(), (14 - d) * 0.9)
      return target
    }
    for (let i = 0; i < fish.length; i++) {
      const f = fish[i]
      place(f, t, tools.dummy.position)
      place(f, t + 0.12, tools.next)
      tools.dummy.lookAt(tools.next)
      tools.dummy.scale.setScalar(f.size)
      tools.dummy.updateMatrix()
      instanced.setMatrixAt(i, tools.dummy.matrix)
    }
    instanced.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh key={count} ref={mesh} args={[geometry, material, count]} frustumCulled={false} />
}

const SCHOOL_A: [number, number, number] = [62, -17, -34]
const SCHOOL_B: [number, number, number] = [-58, -31, 52]

export function FishSchools() {
  return (
    <>
      <School seed={3} share={0.62} centre={SCHOOL_A} radius={9} />
      <School seed={8} share={0.38} centre={SCHOOL_B} radius={7} />
    </>
  )
}
