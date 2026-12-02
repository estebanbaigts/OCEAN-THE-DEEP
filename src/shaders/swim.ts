import { FLIPPER_ROOT, FLUKE_HINGE } from '../scene/whale/anatomy'

/**
 * Cetacean locomotion: a vertical travelling wave whose amplitude grows towards
 * the tail, plus fluke pitch and slow flipper sculling. Evaluated per vertex in
 * the whale's own frame, so it scales with the animal.
 */
export const swimGlsl = /* glsl */ `
uniform float uSwimPhase;
uniform float uSwimAmplitude;
uniform float uBend;
uniform float uLength;

attribute vec2 aFlipper; // weight, side

float swimOffset(float z) {
  float s = clamp(0.5 - z / uLength, -0.05, 1.12);
  float envelope = 0.055 - 0.30 * s + 1.245 * s * s;
  return uSwimAmplitude * envelope * sin(uSwimPhase - s * 3.9);
}

mat3 rotationAbout(vec3 axis, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  float t = 1.0 - c;
  return mat3(
    t * axis.x * axis.x + c,          t * axis.x * axis.y + s * axis.z, t * axis.x * axis.z - s * axis.y,
    t * axis.x * axis.y - s * axis.z, t * axis.y * axis.y + c,          t * axis.y * axis.z + s * axis.x,
    t * axis.x * axis.z + s * axis.y, t * axis.y * axis.z - s * axis.x, t * axis.z * axis.z + c);
}

void swimDeform(inout vec3 p, inout vec3 n) {
  if (aFlipper.x > 0.0) {
    float side = aFlipper.y;
    float scull = (0.14 * sin(uSwimPhase * 0.5 + side * 0.6) - 0.03) * aFlipper.x;
    vec3 root = vec3(side * ${FLIPPER_ROOT.x.toFixed(2)}, ${FLIPPER_ROOT.y.toFixed(2)}, ${FLIPPER_ROOT.z.toFixed(2)});
    mat3 r = rotationAbout(vec3(0.0, 0.0, 1.0), scull * side);
    p = root + r * (p - root);
    n = r * n;
  }

  // Fluke pitch moves the flukes and the tip of the tail stock together.
  vec3 hinge = vec3(0.0, 0.0, -0.5 * uLength + ${FLUKE_HINGE.toFixed(2)});
  float weight = smoothstep(0.0, 1.5, hinge.z - p.z);
  if (weight > 0.0) {
    mat3 r = rotationAbout(vec3(1.0, 0.0, 0.0), 0.30 * cos(uSwimPhase - 4.5));
    p = mix(p, hinge + r * (p - hinge), weight);
    n = normalize(mix(n, r * n, weight));
  }

  // Carry each cross section with the spine and tilt it with the local slope.
  float z = p.z;
  float slope = (swimOffset(z + 0.25) - swimOffset(z - 0.25)) / 0.5;
  float angle = atan(slope);
  float c = cos(angle);
  float s = sin(angle);
  float y = p.y;
  p.y = swimOffset(z) + y * c;
  p.z = z - y * s;
  n = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s);

  // Turning: the spine curves smoothly towards the inside of the path.
  p.x += uBend * p.z * p.z;
  n = normalize(vec3(n.x, n.y, n.z - 2.0 * uBend * p.z * n.x));
}
`
