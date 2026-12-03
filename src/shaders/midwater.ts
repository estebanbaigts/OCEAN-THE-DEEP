/**
 * The empty middle of the descent, about 250 to 550 m. What lives there is placed in a slice of water
 * that repeats all the way down, so the lens meets company at every depth of it.
 */
export const midwaterGlsl = /* glsl */ `
float midWater() {
  float depth = -cameraPosition.y;
  return smoothstep(210.0, 290.0, depth) * (1.0 - smoothstep(540.0, 620.0, depth));
}
// Height of the copy nearest the lens, for a place given within one slice.
float sliceHeight(float y, float slice) {
  return cameraPosition.y + mod(y - cameraPosition.y, slice) - slice * 0.5;
}
// 0 where a copy leaves one edge of the slice to come back at the other.
float sliceKeep(float y, float slice) {
  return midWater() * (1.0 - smoothstep(slice * 0.36, slice * 0.5, abs(y - cameraPosition.y)));
}
`
