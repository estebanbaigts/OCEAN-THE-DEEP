import { DoubleSide, Matrix3, ShaderMaterial, type Texture } from 'three'
import { mediumGlsl } from '../../shaders/ocean'
import { swimGlsl } from '../../shaders/swim'
import { sharedUniforms } from '../../shaders/uniforms'
import { BODY_LENGTH } from './anatomy'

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
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vRest;
varying vec3 vRestNormal;
varying vec2 vUv;

void main() {
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  vec3 v = normalize(cameraPosition - vWorld);
#ifdef EYE
  vec3 n = normalize(vNormalW) * facing;
  vec3 albedo = vec3(0.004, 0.006, 0.008);
  float gloss = 2.6;
  float occlusion = 1.0;
#else
  // Relief of the original million triangle sculpt. The two flanks share the map.
  vec3 detail = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
  detail.x *= vRest.x < 0.0 ? -1.0 : 1.0;
  vec3 relief = detail - normalize(vRestNormal);
  vec3 n = normalize(normalize(vNormalW) + uOrientation * relief) * facing;
  vec3 albedo = texture2D(uAlbedo, vUv).rgb;
  // Calves are smoother and more evenly coloured.
  albedo = mix(albedo, vec3(0.095, 0.150, 0.180), uYouth * 0.45);
  float gloss = 0.24 + uYouth * 0.08;
  float occlusion = 1.0 - 0.2 * smoothstep(0.1, -0.9, vRestNormal.y);
#endif
  vec3 color = seaLight(albedo, n, v, vWorld, gloss, occlusion);
  gl_FragColor = vec4(applyWater(color, vWorld, cameraPosition), 1.0);
}
`

export interface SwimUniforms {
  uSwimPhase: { value: number }
  uSwimAmplitude: { value: number }
  uBend: { value: number }
  uLength: { value: number }
  /** World rotation of the animal, to bring normal map detail into world space. */
  uOrientation: { value: Matrix3 }
}

export function createSwimUniforms(): SwimUniforms {
  return {
    uSwimPhase: { value: 0 },
    uSwimAmplitude: { value: BODY_LENGTH * 0.046 },
    uBend: { value: 0 },
    uLength: { value: BODY_LENGTH },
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
