import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Matrix4, Points, ShaderMaterial, Vector3, Vector4 } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { waterGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { world } from '../../core/world'
import { smoothstep } from '../../core/math'
import { CLOSED, createFeeding, feeding, LEAD } from '../whale/feeding'
import { createLunge, MOUTH, planLunge } from '../whale/lunge'
import { createWhalePose, whalePose } from '../whale/motion'
import { memberPose, POD } from '../whale/pod'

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

const FEEDER = POD.findIndex((m) => m.feeds)

const patchVertexShader = /* glsl */ `
${waterGlsl}
uniform float uPointHeight;
uniform mat4 uLunge;
uniform mat4 uBody;
uniform vec4 uMouth; // distance travelled along the lunge, at opening, at closing; 0..1 closed
uniform float uFade;
attribute vec3 aSeed;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 aL = position + vec3(sin(uTime * (1.3 + aSeed.x) + aSeed.y * 40.0), sin(uTime * (1.7 + aSeed.y) + aSeed.z * 40.0),
                            cos(uTime * (1.1 + aSeed.z) + aSeed.x * 40.0)) * 0.1;
  vec3 p = (uLunge * vec4(aL, 1.0)).xyz;
  float alpha = uFade;
  float r = length(position.xy / vec2(1.5, 3.0));
  float passed = uMouth.x - position.z;
  if (r < 1.0 && position.z > uMouth.y && position.z < uMouth.z) {
    // Engulfed: carried into the pouch, and gone behind the closed lips.
    float k = max(smoothstep(0.0, 4.0, passed), uMouth.w);
    vec3 inside = vec3((aSeed.x - 0.5) * 2.0, mix(-0.4, -2.6, aSeed.y), mix(3.0, 9.0, aSeed.z));
    p = mix(p, (uBody * vec4(inside, 1.0)).xyz, k);
    alpha *= 1.0 - uMouth.w * smoothstep(0.9, 1.0, k);
  } else {
    // The rest is shouldered aside by the head.
    vec2 away = normalize(position.xy + 1e-4) * 1.5 * exp(-4.0 * (r - 1.2) * (r - 1.2)) * smoothstep(-6.0, 0.0, passed);
    p += (uLunge * vec4(away, 0.0, 0.0)).xyz;
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  float pixels = 0.075 * (0.6 + aSeed.x) * uPointHeight / max(dist, 0.2);
  gl_PointSize = clamp(pixels, 1.0, 9.0);
  float depth = max(-p.y, 0.0);
  vColor = vec3(0.85, 0.36, 0.25) * sunAtDepth(depth * 0.35) * (0.75 + causticsAt(p) * 1.4) + vec3(0.12, 0.07, 0.07);
  vColor = mix(vColor, waterColor(normalize(p - cameraPosition), -cameraPosition.y), 1.0 - exp(-dist * 0.012));
  vAlpha = alpha * min(pixels, 1.0) * smoothstep(0.4, 2.0, dist);
}
`

/** The patch a lunge is aimed at: a pure function of time, like the whale that swallows it. */
export function FeedingKrill() {
  const count = Math.max(3500, QUALITY[useExperience((s) => s.quality)].krill)
  const points = useRef<Points>(null)
  const planned = useRef<number | null>(null)
  const v = useMemo(() => ({ meal: createFeeding(), pose: createWhalePose(), lunge: createLunge(), mouth: new Vector3() }), [])
  const geometry = useMemo(() => {
    const random = seeded(311)
    const gauss = () => (random() + random() + random() - 1.5) / 1.5
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions.set([gauss() * 4, gauss() * 4, gauss() * 8], i * 3)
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
        vertexShader: patchVertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms, uLunge: { value: new Matrix4() }, uBody: { value: new Matrix4() }, uMouth: { value: new Vector4() }, uFade: { value: 0 } },
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    const node = points.current
    if (!node) return
    const { u } = feeding(world.time, world.feedRequest, v.meal)
    // Outside a lunge every term reads zero, `frame` included.
    const fade = v.meal.amount + v.meal.frame > 0 ? smoothstep(-LEAD, 3 - LEAD, u) * (1 - smoothstep(15, 30, u)) : 0
    node.visible = fade > 0
    if (!node.visible) return
    const request = world.feedRequest!
    if (planned.current !== request) {
      planned.current = request
      planLunge(request, v.lunge)
      material.uniforms.uLunge.value.copy(v.lunge.matrix)
    }
    const pose = memberPose(FEEDER, world.time, world.surfaceRequest, v.pose, request)
    const { scale } = POD[FEEDER]
    material.uniforms.uBody.value.compose(pose.position, pose.quaternion, v.mouth.setScalar(scale))
    const travelled = v.mouth.copy(MOUTH).multiplyScalar(scale).applyQuaternion(pose.quaternion).add(pose.position).sub(v.lunge.origin).dot(v.lunge.forward)
    material.uniforms.uMouth.value.set(travelled, v.lunge.start, v.lunge.end, smoothstep(CLOSED, CLOSED + 1, u))
    material.uniforms.uFade.value = fade
  })

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} visible={false} />
}
