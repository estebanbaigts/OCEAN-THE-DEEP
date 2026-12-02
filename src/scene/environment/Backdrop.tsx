import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BackSide, Mesh, ShaderMaterial } from 'three'
import { mediumGlsl, skyGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { SURFACE_LAYER } from '../render/layers'

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
  // Pinned to the far plane so that it only fills what nothing else covers.
  gl_Position.z = gl_Position.w * 0.999999;
}
`

const fragmentShader = /* glsl */ `
${mediumGlsl}
${skyGlsl}
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 color = lensBelow(dir) ? waterColor(dir, -cameraPosition.y) : skyColor(normalize(vec3(dir.x, max(dir.y, 0.002), dir.z)));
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
    <mesh ref={mesh} material={material} renderOrder={10} frustumCulled={false} layers={SURFACE_LAYER}>
      <sphereGeometry args={[800, 32, 20]} />
    </mesh>
  )
}
