import { DoubleSide, Matrix3, ShaderMaterial, Vector2, Vector3, type Texture } from 'three'
import { mediumGlsl } from '../../shaders/ocean'
import { swimGlsl } from '../../shaders/swim'
import { sharedUniforms } from '../../shaders/uniforms'
import type { WhaleModel } from './anatomy'

const vertexShader = /* glsl */ `
${swimGlsl}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vRest;
varying vec3 vRestNormal;
varying vec2 vUv;

void main() {
  vUv = uv;
  vRest = position;
  vRestNormal = normal;
  vec3 p = position;
  vec3 n = normal;
  swimDeform(p, n);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const fragmentShader = /* glsl */ `
${mediumGlsl}
uniform sampler2D uAlbedo;
uniform sampler2D uNormalMap;
uniform mat3 uOrientation;
uniform float uYouth;
uniform float uMirrored;
uniform float uWetGlint;
uniform float uGloss;
uniform vec3 uFeed;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vRest;
varying vec3 vRestNormal;
varying vec2 vUv;

void main() {
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  vec3 v = normalize(cameraPosition - vWorld);
  float inner = 0.0;
  float baleen = 0.0;
#ifdef EYE
  vec3 n = normalize(vNormalW) * facing;
  vec3 albedo = vec3(0.004, 0.006, 0.008);
  float gloss = 2.6;
  float occlusion = 1.0;
#else
  // Relief of the original sculpt, millions of triangles. Where the flanks share the map, one is flipped.
  vec3 detail = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
  detail.x *= vRest.x < 0.0 ? uMirrored : 1.0;
  // Inside of the mouth: skin near the front of the head that faces the mouth's axis.
  float axisY = mix(-0.07, 0.39, clamp((vRest.z - 7.5) / 4.5, 0.0, 1.0));
  vec2 inward = normalize(vec2(-0.6 * vRest.x, axisY - vRest.y));
  inner = smoothstep(0.05, 0.3, dot(vRestNormal.xy, inward)) * smoothstep(6.0, 6.6, vRest.z)
    * (1.0 - smoothstep(1.3, 1.45, abs(vRest.x))) * (1.0 - smoothstep(0.9, 1.05, vRest.y)) * smoothstep(0.02, 0.2, uFeed.x);
  vec3 relief = (detail - normalize(vRestNormal)) * (1.0 - inner);
  vec3 n = normalize(normalize(vNormalW) + uOrientation * relief) * facing;
  vec3 albedo = texture2D(uAlbedo, vUv).rgb;
  // Calves are smoother and more evenly coloured.
  albedo = mix(albedo, vec3(0.095, 0.150, 0.180), uYouth * 0.45);
  float gloss = uGloss + uYouth * 0.08;
  float occlusion = 1.0 - 0.2 * smoothstep(0.1, -0.9, vRestNormal.y);
  albedo = mix(albedo, vec3(0.36, 0.15, 0.14), inner);
  // Dark fringed plates of baleen hang along the upper jaw, narrowing towards its tip.
  float edge = mix(0.95, 0.4, smoothstep(8.0, 12.3, vRest.z));
  baleen = inner * step(axisY, vRest.y) * smoothstep(edge - 0.12, edge + 0.12, abs(vRest.x));
  float plates = smoothstep(0.25, 0.75, abs(fract(vRest.z * 4.0) * 2.0 - 1.0));
  albedo = mix(albedo, mix(vec3(0.006), vec3(0.075, 0.07, 0.065), plates), baleen);
  gloss *= 1.0 - 0.7 * inner;
#endif
  wetGlint = uWetGlint;
  vec3 color = seaLight(albedo, n, v, vWorld, gloss, occlusion);
  // Where daylight gives out, a lamp carried with the lens models the animal, and a cold light from
  // high above draws its outline before the lamp can reach it. Both are staging.
  float dark = smoothstep(170.0, 330.0, -cameraPosition.y);
  if (dark > 0.0) {
    float dist = distance(cameraPosition, vWorld);
    float key = max(dot(n, normalize(v + vec3(0.0, 0.45, 0.0))), 0.0);
    float reach = exp(-max(dist - 8.0, 0.0) * 0.07);
    vec3 lit = (albedo * vec3(3.6, 4.2, 4.6) * (0.1 + pow(key, 1.8)) + vec3(0.1, 0.15, 0.19) * pow(key, 24.0) * gloss) * reach;
    vec3 skin = normalize(vNormalW) * facing;
    float edge = pow(1.0 - max(dot(skin, v), 0.0), 3.0) * smoothstep(-0.45, 0.85, skin.y);
    lit += vec3(0.02, 0.15, 0.27) * (edge + 0.07 * pow(max(n.y, 0.0), 3.0)) * exp(-dist * 0.025);
    color += lit * dark * occlusion;
  }
#ifndef EYE
  // Little light reaches into the open mouth: a faint fill keeps its shape readable.
  color += mix(vec3(0.045, 0.022, 0.024), albedo * 0.25, baleen) * inner;
#endif
  gl_FragColor = vec4(applyWater(color, vWorld, cameraPosition), 1.0);
}
`

export interface SwimUniforms {
  uSwimPhase: { value: number }
  uSwimAmplitude: { value: number }
  uBend: { value: number }
  uLength: { value: number }
  uFlipperRoot: { value: Vector3 }
  uScull: { value: Vector2 }
  uFluke: { value: Vector3 }
  /** -1 when both flanks share one half of the normal map. */
  uMirrored: { value: number }
  uWetGlint: { value: number }
  uGloss: { value: number }
  /** Gape, filling wave and fullness of the throat pouch. */
  uFeed: { value: Vector3 }
  /** World rotation of the animal, to bring normal map detail into world space. */
  uOrientation: { value: Matrix3 }
}

/** Metres of vertical travel of the swimming wave. */
export const swimAmplitude = (model: WhaleModel) => model.length * 0.046

export function createSwimUniforms(model: WhaleModel): SwimUniforms {
  const { length, flipper, fluke } = model
  return {
    uSwimPhase: { value: 0 },
    uSwimAmplitude: { value: swimAmplitude(model) },
    uBend: { value: 0 },
    uLength: { value: length },
    uFlipperRoot: { value: new Vector3(flipper.x, flipper.y, flipper.z) },
    uScull: { value: new Vector2(flipper.swing, flipper.bias) },
    uFluke: { value: new Vector3(fluke.y, fluke.hinge, fluke.ramp) },
    uMirrored: { value: model.mirroredUv ? -1 : 1 },
    uWetGlint: { value: model.wetGlint },
    uGloss: { value: model.gloss ?? 0.24 },
    uFeed: { value: new Vector3() },
    uOrientation: { value: new Matrix3() },
  }
}

export function createWhaleMaterial(swim: SwimUniforms, albedo: Texture, normalMap: Texture, youth: number, eye = false) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: eye ? { EYE: '' } : {},
    uniforms: {
      ...sharedUniforms,
      ...swim,
      uAlbedo: { value: albedo },
      uNormalMap: { value: normalMap },
      uYouth: { value: youth },
    },
    side: DoubleSide,
  })
}
