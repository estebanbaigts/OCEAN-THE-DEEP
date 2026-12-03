/**
 * What an animal does to the sea around it: rings spreading from every impact
 * (deep water waves, so long ones run ahead), the bulge of water pushed aside by
 * the hull and the V of waves trailing behind it.
 */
export const disturbanceGlsl = /* glsl */ `
uniform vec4 uRipples[16]; // x, z, birth time, amplitude in metres
uniform vec4 uWake;        // x, z, heading, strength
uniform float uWakeScale;

float disturbanceHeight(vec2 xz, float time) {
  float height = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 ripple = uRipples[i];
    float age = time - ripple.z;
    if (age <= 0.0 || age > 7.0) continue;
    float r = distance(xz, ripple.xy);
    float front = r - (0.35 + 2.3 * age);
    float envelope = exp(-front * front / (0.9 + age * 0.9));
    height += ripple.w * envelope * sin(front * 4.2) * exp(-age * 0.42) / (1.0 + r * 0.28);
  }
  if (uWake.w > 0.01) {
    vec2 rel = xz - uWake.xy;
    vec2 axis = vec2(sin(uWake.z), cos(uWake.z));
    float along = dot(rel, axis);
    float across = abs(dot(rel, vec2(axis.y, -axis.x)));
    float hull = length(vec2((along / uWakeScale + 1.5) / 14.0, across / (2.6 * uWakeScale)));
    float rim = (hull - 1.15) * 2.4;
    height += 0.24 * uWakeScale * exp(-rim * rim) * uWake.w;
    // Kelvin wake: two arms opening at about 19.5 degrees behind the head.
    float behind = 9.0 * uWakeScale - along;
    if (behind > 0.0) {
      float arm = across - (1.2 * uWakeScale + behind * 0.354);
      height += 0.2 * uWakeScale * uWakeScale * exp(-arm * arm / (1.0 + behind * 0.12)) * cos(arm * 2.9 + behind * 0.35) * exp(-behind * 0.035) * uWake.w;
    }
  }
  return height;
}

float impactFoam(vec2 xz, float time) {
  float foam = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 ripple = uRipples[i];
    float age = time - ripple.z;
    if (age <= 0.0 || age > 6.0) continue;
    float r = distance(xz, ripple.xy);
    foam += ripple.w * 2.6 * exp(-r * r / (0.5 + age * 1.7)) * exp(-age * 0.55);
  }
  return foam;
}
`
