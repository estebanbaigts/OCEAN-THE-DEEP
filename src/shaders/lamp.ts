/** A weak lamp on the camera for the dark: a soft cone that dies within a few metres. `mv` is in view space. */
export const lampGlsl = /* glsl */ `
float lampAt(vec3 mv) {
  float d = length(mv);
  float cone = smoothstep(0.8, 0.985, -mv.z / max(d, 0.001));
  // Switched on only as daylight runs out.
  return cone * smoothstep(250.0, 450.0, -cameraPosition.y) / (1.0 + d * d * 0.03);
}
`
