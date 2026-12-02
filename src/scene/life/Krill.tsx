import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { waterGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { createWhalePose, whalePose } from '../whale/motion'

const SWARMS = 7

const vertexShader = /* glsl */ `
${waterGlsl}
uniform vec4 uWhales[5];
uniform float uPointHeight;
attribute vec3 aSeed;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = position;
  p += vec3(sin(uTime * (1.3 + aSeed.x) + aSeed.y * 40.0), sin(uTime * (1.7 + aSeed.y) + aSeed.z * 40.0),
            cos(uTime * (1.1 + aSeed.z) + aSeed.x * 40.0)) * 0.16;
  // Whole swarms breathe and swirl slowly.
  p.x += sin(uTime * 0.11 + p.y * 0.5) * 0.7;
  p.z += cos(uTime * 0.09 + p.x * 0.3) * 0.7;
  for (int i = 0; i < 5; i++) {
    vec3 away = p - uWhales[i].xyz;
    float reach = uWhales[i].w * 0.55 + 1.5;
    float d = length(away);
    if (d < reach) p += away / max(d, 0.01) * (reach - d);
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  float pixels = 0.04 * (0.6 + aSeed.x) * uPointHeight / max(dist, 0.2);
  gl_PointSize = clamp(pixels, 1.0, 7.0);
  float depth = max(-p.y, 0.0);
  vColor = vec3(0.30, 0.17, 0.15) * sunAtDepth(depth * 0.6) * (0.75 + causticsAt(p) * 1.6) + vec3(0.02, 0.07, 0.09);
  vColor = mix(vColor, waterColor(normalize(p - cameraPosition), -cameraPosition.y), 1.0 - exp(-dist * 0.02));
  vAlpha = min(pixels, 1.0) * smoothstep(0.4, 2.0, dist) * (1.0 - smoothstep(45.0, 85.0, dist)) * step(cameraPosition.y, 0.0);
}
`

const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = (gl_PointCoord - 0.5) * vec2(1.0, 2.1);
  float body = 1.0 - smoothstep(0.28, 0.5, length(c));
  if (body * vAlpha < 0.02) discard;
  gl_FragColor = vec4(vColor, body * vAlpha * 0.72);
}
`

/** Swarms of krill along the route of the whales: what a blue whale is looking for. */
export function Krill() {
  const count = QUALITY[useExperience((s) => s.quality)].krill
  const geometry = useMemo(() => {
    const random = seeded(77)
    const pose = createWhalePose()
    const centres = Array.from({ length: SWARMS }, (_, i) => {
      whalePose(95 + i * 36, pose)
      return pose.position.clone().add(new Vector3((random() - 0.5) * 18, -6 + random() * 9, (random() - 0.5) * 18))
    })
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 3)
    const gauss = () => (random() + random() + random() - 1.5) / 1.5
    for (let i = 0; i < count; i++) {
      const c = centres[i % SWARMS]
      positions.set([c.x + gauss() * 9, c.y + gauss() * 3.5, c.z + gauss() * 9], i * 3)
      seeds.set([random(), random(), random()], i * 3)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    g.setAttribute('aSeed', new BufferAttribute(seeds, 3))
    return g
  }, [count])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms },
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
