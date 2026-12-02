import { DoubleSide, ShaderMaterial } from 'three'
import { noiseGlsl, oceanGlsl } from '../../shaders/ocean'
import { swimGlsl } from '../../shaders/swim'
import { sharedUniforms } from '../../shaders/uniforms'
import { BODY_LENGTH, MOUTH_END } from './anatomy'

const vertexShader = /* glsl */ `
${swimGlsl}
attribute vec2 aBody;
attribute vec2 aDetail;

varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vRest;
varying vec3 vRestNormal;
varying vec2 vBody;
varying vec2 vDetail;
varying float vPart;

void main() {
  vRest = position;
  vRestNormal = normal;
  vBody = aBody;
  vDetail = aDetail;
  vPart = aPart.x;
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
${noiseGlsl}
${oceanGlsl}

varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vRest;
varying vec3 vRestNormal;
varying vec2 vBody;
varying vec2 vDetail;
varying float vPart;

#define PI 3.14159265

// Perturbs a normal from a height field using screen-space derivatives.
vec3 bumpNormal(vec3 n, vec3 pos, float height, float facing) {
  vec3 dpx = dFdx(pos);
  vec3 dpy = dFdy(pos);
  vec3 r1 = cross(dpy, n);
  vec3 r2 = cross(n, dpx);
  float det = dot(dpx, r1) * facing;
  vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * n - grad);
}

void main() {
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  vec3 n = normalize(vNormalW) * facing;
  vec3 v = normalize(cameraPosition - vWorld);
  float part = floor(vPart + 0.5);
  bool isBody = part == 0.0;

  float s = vBody.x;
  float theta = vBody.y * 2.0 * PI;
  float ventral = smoothstep(0.15, -0.9, cos(theta));
  if (!isBody) ventral = smoothstep(0.25, -0.65, vRestNormal.y);

  // Skin: slate blue back, paler belly, irregular mottling, speckles and old scars.
  vec3 warp = vec3(fbm3(vRest * 0.55), fbm3(vRest * 0.55 + 7.3), fbm3(vRest * 0.55 + 13.1)) - 0.47;
  vec3 q = vRest * vec3(1.0, 1.0, 0.62) + warp * 1.5;
  float broad = fbm3(q * 0.42);
  float mottle = smoothstep(0.47, 0.66, fbm3(q * 1.65));
  float freckle = smoothstep(0.60, 0.78, noise3(q * 6.2)) * smoothstep(0.35, 0.62, fbm3(q * 0.9));
  float grain = noise3(vRest * 23.0);

  vec3 back = vec3(0.036, 0.074, 0.102);
  vec3 flank = vec3(0.105, 0.165, 0.200);
  vec3 belly = vec3(0.210, 0.275, 0.295);
  vec3 albedo = mix(back, flank, smoothstep(0.34, 0.64, broad));
  albedo = mix(albedo, belly, ventral * 0.82);
  float mottleZone = smoothstep(0.05, 0.3, s) * (1.0 - 0.45 * ventral);
  albedo = mix(albedo, vec3(0.215, 0.305, 0.345), mottle * mottleZone * 0.78);
  albedo += vec3(0.115, 0.145, 0.155) * freckle * 0.55;
  albedo *= 0.9 + 0.2 * grain;

  float scarField = noise3(vec3(vRest.x * 5.0, vRest.y * 11.0, vRest.z * 0.75) + warp * 4.0);
  float scar = smoothstep(0.83, 0.9, scarField) * smoothstep(0.55, 0.7, noise3(vRest * 0.5 + 21.0));
  albedo = mix(albedo, vec3(0.30, 0.36, 0.37), scar * 0.6);

  // Dark dorsal head, pale leading edges on flippers.
  if (isBody) albedo *= mix(1.0, 0.72, (1.0 - smoothstep(0.12, 0.27, s)) * smoothstep(0.0, 0.8, cos(theta)));
  if (part == 1.0) albedo = mix(albedo, vec3(0.34, 0.43, 0.45), ventral * 0.85);
  if (part == 2.0) albedo *= 0.85 - 0.3 * ventral; // the underside of the flukes is dark

  float height = (fbm3(vRest * 5.5) - 0.5) * 0.018 + (grain - 0.5) * 0.0025;
  float occlusion = 1.0;
  float gloss = 0.20 + 0.12 * broad;

  if (isBody) {
    // Ventral throat pleats, from the chin to the navel.
    float fromBelly = theta - PI;
    float below = mix(1.0 - smoothstep(-0.35, -0.02, vDetail.x), 1.0, smoothstep(0.215, 0.245, s));
    float pleatZone = (1.0 - smoothstep(1.12, 1.42, abs(fromBelly)))
      * smoothstep(0.012, 0.05, s) * (1.0 - smoothstep(0.47, 0.585, s + 0.05 * abs(fromBelly)))
      * below;
    float g = fromBelly * 22.5
      + (noise3(vec3(s * 11.0, fromBelly * 2.4, 0.0)) - 0.5) * 0.6
      + (noise3(vec3(s * 4.0, fromBelly * 6.0, 4.0)) - 0.5) * 0.5;
    float cell = abs(fract(g) - 0.5) * 2.0;
    float furrow = smoothstep(0.62, 1.0, cell);
    float aa = 1.0 - smoothstep(0.13, 0.38, fwidth(g));
    furrow = mix(0.17, furrow, aa) * (0.72 + 0.55 * noise3(vec3(g * 0.6, s * 7.0, 2.0)));
    height += ((1.0 - cell * cell) * 0.075 * aa - furrow * 0.025) * pleatZone;
    albedo = mix(albedo, albedo * 0.62, furrow * pleatZone);
    albedo = mix(albedo, vec3(0.25, 0.31, 0.32), pleatZone * 0.24 * (1.0 - furrow) * (0.4 + 1.2 * broad));
    albedo = mix(albedo, flank * 0.8, pleatZone * smoothstep(0.52, 0.72, fbm3(q * 0.8 + 31.0)) * 0.6);
    occlusion *= 1.0 - 0.28 * furrow * pleatZone;

    // Lip crease.
    float lipFade = 1.0 - smoothstep(${(MOUTH_END - 0.006).toFixed(3)}, ${MOUTH_END.toFixed(3)}, s);
    float lipLine = (1.0 - smoothstep(0.015, 0.075, abs(vDetail.x))) * lipFade;
    albedo = mix(albedo, vec3(0.006, 0.012, 0.016), lipLine * 0.92);
    height -= lipLine * 0.06;
    occlusion *= 1.0 - 0.4 * lipLine;

    // Eye: dark globe inside folded lids.
    float globe = 1.0 - smoothstep(0.105, 0.13, vDetail.y);
    float lids = (1.0 - smoothstep(0.13, 0.42, vDetail.y)) * (1.0 - globe);
    albedo = mix(albedo, albedo * 0.55, lids);
    height += sin(vDetail.y * 46.0) * 0.012 * lids;
    albedo = mix(albedo, vec3(0.003, 0.004, 0.005), globe);
    gloss = mix(gloss, 2.4, globe);

    // Paired blowholes behind the splash guard.
    vec2 hole = vec2((abs(vRest.x) - 0.16 - (s - 0.19) * 7.0) / 0.065, (s - 0.19) * ${BODY_LENGTH.toFixed(1)} / 0.34);
    float blow = (1.0 - smoothstep(0.55, 1.0, length(hole))) * step(0.5, cos(theta));
    albedo = mix(albedo, vec3(0.004, 0.007, 0.01), blow);
    height -= blow * 0.07;
  }

  n = bumpNormal(n, vWorld, height, facing);

  // Soft self occlusion where the body hides the sea around it.
  occlusion *= 1.0 - 0.22 * ventral * (isBody ? smoothstep(0.2, 0.45, s) : 0.0);

  vec3 color = underwaterLight(albedo, n, v, vWorld, gloss, occlusion);
  color = applyWater(color, vWorld, cameraPosition);
  gl_FragColor = vec4(color, 1.0);
}
`

export interface SwimUniforms {
  uSwimPhase: { value: number }
  uSwimAmplitude: { value: number }
  uBend: { value: number }
  uLength: { value: number }
}

export function createSwimUniforms(length = BODY_LENGTH): SwimUniforms {
  return {
    uSwimPhase: { value: 0 },
    uSwimAmplitude: { value: length * 0.046 },
    uBend: { value: 0 },
    uLength: { value: length },
  }
}

export function createWhaleMaterial(swim: SwimUniforms) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { ...sharedUniforms, ...swim },
    side: DoubleSide,
  })
}
