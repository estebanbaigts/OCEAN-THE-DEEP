import { useEffect, useMemo } from 'react'
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { waterGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'

const BOX = 96
const TENTACLES = 14

const vertexShader = /* glsl */ `
uniform float uTime;
attribute float aTail; // 0 on the bell, 0..1 along a tentacle
attribute vec4 aPlace; // x, depth, z, size
attribute float aPhase;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vTail;
varying float vRim;
varying float vFade;

void main() {
  float beat = uTime * 1.5 + aPhase * 6.28;
  float squeeze = sin(beat);
  vec3 p = position;
  vRim = 1.0 - clamp(p.y * 2.4, 0.0, 1.0);
  if (aTail == 0.0) {
    p.xz *= 1.0 - 0.18 * squeeze * (1.0 - p.y);
    p.y *= 1.0 + 0.16 * squeeze;
  } else {
    p.xz *= 1.0 - 0.18 * sin(beat - aTail * 2.0);
    p.x += sin(beat * 0.7 - aTail * 5.0 + p.z * 9.0) * 0.14 * aTail;
    p.z += cos(beat * 0.6 - aTail * 4.0 + p.x * 9.0) * 0.14 * aTail;
  }
  vec3 centre = vec3(aPlace.x, aPlace.y, aPlace.z) + vec3(0.12, 0.0, 0.07) * uTime;
  centre.y += sin(uTime * 0.19 + aPhase * 17.0) * 1.4 + squeeze * 0.07;
  centre.xz = mod(centre.xz - cameraPosition.xz + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) + cameraPosition.xz - ${(BOX / 2).toFixed(1)};
  vec3 w = centre + p * aPlace.w;
  vWorld = w;
  vNormalW = normal;
  vTail = aTail;
  float d = distance(w, cameraPosition);
  vFade = smoothstep(1.5, 4.0, d) * (1.0 - smoothstep(30.0, ${(BOX / 2).toFixed(1)}, d)) * step(cameraPosition.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`

const fragmentShader = /* glsl */ `
${waterGlsl}
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vTail;
varying float vRim;
varying float vFade;
void main() {
  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  vec3 v = -ray / dist;
  float edge = 1.0 - abs(dot(normalize(vNormalW), v));
  float depth = max(-vWorld.y, 0.0);
  vec3 tint = mix(vec3(0.34, 0.52, 0.68), vec3(0.75, 0.62, 0.78), vRim);
  vec3 color = tint * sunAtDepth(depth) * (0.35 + 0.9 * edge) + vec3(0.02, 0.09, 0.12);
  color = mix(color, waterColor(ray / dist, -cameraPosition.y), 1.0 - exp(-dist * 0.024));
  float alpha = vTail > 0.0 ? 0.34 * (1.0 - vTail) : 0.12 + 0.55 * edge * edge + 0.2 * smoothstep(0.75, 1.0, vRim);
  gl_FragColor = vec4(color, alpha * vFade);
}
`

/** A translucent bell with a fringe of thin tentacles, one unit across. */
export function createJellyfish() {
  const positions: number[] = []
  const normals: number[] = []
  const tails: number[] = []
  const index: number[] = []
  const rings = 9
  const around = 22
  for (let j = 0; j <= rings; j++) {
    const a = (j / rings) * Math.PI * 0.56
    for (let i = 0; i <= around; i++) {
      const b = (i / around) * Math.PI * 2
      const r = Math.sin(a) * 0.5
      positions.push(Math.cos(b) * r, Math.cos(a) * 0.34 + 0.07, Math.sin(b) * r)
      normals.push(Math.sin(a) * Math.cos(b) * 0.68, Math.cos(a), Math.sin(a) * Math.sin(b) * 0.68)
      tails.push(0)
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i
      const c = a + around + 1
      index.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  const segments = 9
  for (let t = 0; t < TENTACLES; t++) {
    const b = (t / TENTACLES) * Math.PI * 2
    const reach = t % 2 === 0 ? 1.25 : 0.7
    const base = positions.length / 3
    for (let j = 0; j <= segments; j++) {
      const s = j / segments
      const width = 0.011 * (1 - s) + 0.002
      for (const side of [-1, 1]) {
        positions.push(Math.cos(b) * 0.46 * (1 - 0.3 * s) - Math.sin(b) * width * side, 0.02 - s * reach, Math.sin(b) * 0.46 * (1 - 0.3 * s) + Math.cos(b) * width * side)
        normals.push(Math.cos(b), 0, Math.sin(b))
        tails.push(Math.max(s, 0.001))
      }
    }
    for (let j = 0; j < segments; j++) {
      const a = base + j * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  return { positions, normals, tails, index }
}

export function Jellyfish() {
  const count = QUALITY[useExperience((s) => s.quality)].jellyfish
  const geometry = useMemo(() => {
    const random = seeded(55)
    const shape = createJellyfish()
    const g = new InstancedBufferGeometry()
    g.setIndex(shape.index)
    g.setAttribute('position', new BufferAttribute(new Float32Array(shape.positions), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(shape.normals), 3))
    g.setAttribute('aTail', new BufferAttribute(new Float32Array(shape.tails), 1))
    const place = new Float32Array(count * 4)
    const phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      place.set([random() * BOX, -7 - random() ** 1.4 * 34, random() * BOX, 0.22 + random() ** 2 * 0.5], i * 4)
      phase[i] = random()
    }
    g.setAttribute('aPlace', new InstancedBufferAttribute(place, 4))
    g.setAttribute('aPhase', new InstancedBufferAttribute(phase, 1))
    g.instanceCount = count
    return g
  }, [count])
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...sharedUniforms }, transparent: true, depthWrite: false, side: DoubleSide }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
