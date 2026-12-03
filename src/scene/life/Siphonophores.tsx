import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from 'three'
import { seeded } from '../../core/random'
import { midwaterGlsl } from '../../shaders/midwater'
import { sharedUniforms } from '../../shaders/uniforms'
import { ABYSS_FLOOR } from '../whale/deep'

/**
 * Centre above the floor of the dive, direction of the colony and its length in metres.
 * A `layer` colony has no depth of its own: its height is a place in the repeating slice of mid-water.
 */
const CHAINS = [
  { centre: [-1, 0.6, 0], along: [0.75, 0.45, -0.5], length: 17 },
  { centre: [-9, -3, 8], along: [-0.2, 0.9, 0.35], length: 11 },
  { centre: [7, 5, -11], along: [0.9, -0.15, 0.4], length: 14 },
  // Met on the way down, from about 250 to 550 m.
  { centre: [-4, 4, 6], along: [0.5, 0.8, 0.3], length: 12, layer: true },
  { centre: [6, 15, -5], along: [-0.7, 0.4, 0.6], length: 9, layer: true },
  { centre: [8, 26, 9], along: [0.2, 0.95, -0.25], length: 13, layer: true },
  { centre: [-8, 37, -6], along: [0.8, 0.3, 0.5], length: 10, layer: true },
  { centre: [2, 48, 8], along: [-0.4, 0.75, -0.5], length: 11, layer: true },
]
const BEADS = 130
const BELLS = 14
const STEM = 90
/** Metres of the repeating slice of mid-water. */
const SLICE = 56

const vertexShader = /* glsl */ `
${midwaterGlsl}
uniform float uTime;
uniform float uPointHeight;
attribute vec4 aCentre; // xyz, length
attribute vec4 aAlong; // direction, phase
attribute vec3 aOffset;
attribute vec3 aPart; // position along the colony, kind (0 stem, 1 bead, 2 swimming bell), seed
attribute float aLayer;
varying vec3 vColor;
varying float vBell;

void main() {
  float s = aPart.x;
  float k = aAlong.w;
  vec3 along = normalize(aAlong.xyz);
  vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, along);
  vec3 centre = vec3(0.0, -${ABYSS_FLOOR.toFixed(1)}, 0.0) + aCentre.xyz;
  float keep = 1.0;
  if (aLayer > 0.5) {
    centre.y = sliceHeight(aCentre.y, ${SLICE.toFixed(1)});
    keep = sliceKeep(centre.y, ${SLICE.toFixed(1)});
    // Each copy down the water column stands somewhere else about the axis, so none is met twice alike.
    float turn = floor((centre.y - aCentre.y + ${ABYSS_FLOOR.toFixed(1)}) / ${SLICE.toFixed(1)} + 0.5) * 2.4;
    centre.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * centre.xz;
    along.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * along.xz;
  }
  vec3 p = centre + along * (s - 0.5) * aCentre.w;
  p += side * (sin(s * 8.0 - uTime * 0.34 + k) * 1.1 + sin(s * 19.0 - uTime * 0.5) * 0.16) * (0.35 + s);
  p += up * (sin(s * 5.0 + uTime * 0.27 + k * 2.0) * 1.4 + cos(s * 17.0 - uTime * 0.4 + k) * 0.14) * (0.35 + s);
  // Filaments trail below the stem and sway more the further they hang.
  p += aOffset + vec3(sin(uTime * 0.7 + aPart.z * 40.0 + aOffset.y * 3.0), 0.0, cos(uTime * 0.6 + aPart.z * 31.0 + aOffset.y * 4.0)) * abs(aOffset.y) * 0.18;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float dist = length(mv.xyz);
  float fade = smoothstep(1.0, 3.0, dist) * exp(-dist * 0.04) * step(cameraPosition.y, -150.0);
  // A slow wave of light travels from the swimming bells to the tail.
  float pulse = pow(0.5 + 0.5 * sin(s * 12.0 - uTime * 1.7 + k * 3.0), 6.0);
  vBell = step(1.5, aPart.y);
  float size = vBell > 0.5 ? 0.22 - s * 0.8 : 0.045 + 0.1 * aPart.z * aPart.z;
  float pixels = size * uPointHeight / max(-mv.z, 0.1);
  gl_PointSize = clamp(pixels * 2.0, 1.5, 90.0);
  vec3 cool = vec3(0.04, 0.5, 1.0);
  vec3 warm = vec3(1.0, 0.34, 0.12);
  if (aPart.y < 0.5) vColor = cool * (0.1 + 0.35 * pulse) * (1.0 + 2.0 * aOffset.y);
  else if (vBell > 0.5) vColor = vec3(0.1, 0.55, 0.95) * (0.22 + 0.45 * pulse);
  else vColor = mix(cool, warm, step(0.86, aPart.z)) * (0.25 + 2.6 * pulse * (0.4 + aPart.z)) * min(pixels, 1.0);
  vColor *= fade * keep;
}
`

const pointFragment = /* glsl */ `
varying vec3 vColor;
varying float vBell;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float bead = exp(-r * r * 12.0) + 0.18 * exp(-r * r * 3.0) * (1.0 - r);
  // A swimming bell is nearly clear, a little brighter along its wall.
  vec2 q = gl_PointCoord - 0.5;
  float wall = (exp(-pow((r - 0.6) * 4.0, 2.0)) * (0.35 + 1.3 * max(q.y, 0.0)) + 0.22 * (1.0 - r * r)) * (1.0 - smoothstep(0.8, 1.0, r));
  gl_FragColor = vec4(vColor * mix(bead, wall, vBell), 1.0);
}
`

const lineFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(max(vColor, 0.0), 1.0);
}
`

function createColonies() {
  const random = seeded(133)
  const points: number[][] = [[], [], [], []]
  const lines: number[][] = [[], [], [], []]
  const layers: number[][] = [[], []]
  const side = new Vector3()
  CHAINS.forEach((chain, c) => {
    const put = (into: number[][], s: number, kind: number, seed: number, offset: Vector3) => {
      layers[into === points ? 0 : 1].push(chain.layer ? 1 : 0)
      into[0].push(...chain.centre, chain.length)
      into[1].push(...chain.along, c * 2.1)
      into[2].push(offset.x, offset.y, offset.z)
      into[3].push(s, kind, seed)
    }
    const none = new Vector3()
    for (let i = 0; i < STEM; i++) for (const end of [i, i + 1]) put(lines, end / STEM, 0, 0, none)
    for (let i = 0; i < BELLS; i++) {
      put(points, (i / BELLS) * 0.12, 2, random(), side.set(0, i % 2 ? 0.07 : -0.07, i % 3 ? 0.04 : -0.04))
    }
    for (let i = 0; i < BEADS; i++) {
      const s = 0.15 + (i / BEADS) * 0.85
      put(points, s, 1, random(), side.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.28))
      if (i % 3 !== 0) continue
      const seed = random()
      const reach = 0.3 + random() ** 2 * 1.3
      const lean = new Vector3(random() - 0.5, -1, random() - 0.5).multiplyScalar(reach)
      for (let j = 0; j < 4; j++) for (const end of [j, j + 1]) put(lines, s, 0, seed, side.copy(lean).multiplyScalar(end / 4))
      put(points, s, 1, seed * 0.7, lean)
    }
  })
  return [points, lines].map(([centre, along, offset, part], i) => {
    const g = new BufferGeometry()
    // Positions are built in the shader; three only needs the attribute to count the vertices.
    g.setAttribute('position', new BufferAttribute(new Float32Array(offset), 3))
    g.setAttribute('aCentre', new BufferAttribute(new Float32Array(centre), 4))
    g.setAttribute('aAlong', new BufferAttribute(new Float32Array(along), 4))
    g.setAttribute('aOffset', new BufferAttribute(new Float32Array(offset), 3))
    g.setAttribute('aPart', new BufferAttribute(new Float32Array(part), 3))
    g.setAttribute('aLayer', new BufferAttribute(new Float32Array(layers[i]), 1))
    return g
  })
}

/** Colonial chains of light, met on the way down and waiting where the dive ends. */
export function Siphonophores() {
  const [beads, threads] = useMemo(createColonies, [])
  const [points, lines] = useMemo(
    () =>
      [pointFragment, lineFragment].map(
        (fragmentShader) => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...sharedUniforms }, transparent: true, depthWrite: false, blending: AdditiveBlending }),
      ),
    [],
  )
  useEffect(
    () => () => {
      for (const disposable of [beads, threads, points, lines]) disposable.dispose()
    },
    [beads, threads, points, lines],
  )
  return (
    <>
      <points geometry={beads} material={points} frustumCulled={false} />
      <lineSegments geometry={threads} material={lines} frustumCulled={false} />
    </>
  )
}
