import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BackSide, Mesh, ShaderMaterial } from 'three'
import { noiseGlsl, oceanGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { skyGlsl } from '../../shaders/waves'

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const fragmentShader = /* glsl */ `
${noiseGlsl}
${oceanGlsl}
${skyGlsl}
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 color;
  if (cameraPosition.y > 0.0) {
    color = skyColor(normalize(vec3(dir.x, max(dir.y, 0.0), dir.z)));
  } else {
    color = waterColor(dir, -cameraPosition.y);
    // Break up banding and suggest drifting density in the far field.
    color *= 0.93 + 0.14 * fbm3(dir * 3.5 + vec3(uTime * 0.012, 0.0, 0.0));
  }
  gl_FragColor = vec4(color, 1.0);
}
`

/** Infinite surroundings: open water below the surface, sky above it. */
export function Backdrop() {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...sharedUniforms }, side: BackSide, depthWrite: false }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ camera }) => mesh.current?.position.copy(camera.position))
  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[600, 48, 32]} />
    </mesh>
  )
}
