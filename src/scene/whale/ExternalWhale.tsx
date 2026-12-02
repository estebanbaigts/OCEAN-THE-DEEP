import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  InterleavedBufferAttribute,
  Matrix3,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Texture,
  Vector3,
} from 'three'
import { oceanGlsl } from '../../shaders/ocean'
import { swimGlsl } from '../../shaders/swim'
import { sharedUniforms } from '../../shaders/uniforms'
import { BODY_LENGTH } from './anatomy'
import type { SwimUniforms } from './whaleMaterial'

const vertexShader = /* glsl */ `
${swimGlsl}
varying vec3 vWorld;
varying vec3 vNormalW;
uniform mat3 uUvTransform;
varying vec2 vUv;
void main() {
  vUv = (uUvTransform * vec3(uv, 1.0)).xy;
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
${oceanGlsl}
uniform sampler2D uMap;
uniform bool uHasMap;
uniform vec3 uColor;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec2 vUv;
void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 albedo = uColor;
  if (uHasMap) albedo *= texture2D(uMap, vUv).rgb;
  vec3 color = underwaterLight(albedo, n, v, vWorld, 0.25, 1.0);
  gl_FragColor = vec4(applyWater(color, vWorld, cameraPosition), 1.0);
}
`

/** Decodes quantised or interleaved attributes into plain floats before transforming them. */
function toFloat(attribute: BufferAttribute | InterleavedBufferAttribute) {
  const size = attribute.itemSize
  const data = new Float32Array(attribute.count * size)
  for (let i = 0; i < attribute.count; i++) {
    for (let c = 0; c < size; c++) data[i * size + c] = attribute.getComponent(i, c)
  }
  return new BufferAttribute(data, size)
}

/** Mirrored nodes turn triangles inside out once their transform is baked in. */
function reverseWinding(geometry: BufferGeometry) {
  const index = geometry.getIndex()
  const count = index ? index.count : geometry.getAttribute('position').count
  const order = Array.from({ length: count }, (_, i) => (index ? index.getX(i) : i))
  for (let i = 0; i + 2 < count; i += 3) [order[i + 1], order[i + 2]] = [order[i + 2], order[i + 1]]
  geometry.setIndex(order)
}

/**
 * Renders an imported whale through the same water and swimming shaders. The
 * model must be static (unskinned), Y up, with its head towards +Z.
 */
export function ExternalWhale({ url, swim }: { url: string; swim: SwimUniforms }) {
  const { scene } = useGLTF(url)

  const parts = useMemo(() => {
    scene.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(scene)
    const size = bounds.getSize(new Vector3())
    const centre = bounds.getCenter(new Vector3())
    const scale = BODY_LENGTH / size.z
    const result: { geometry: BufferGeometry; material: ShaderMaterial }[] = []
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const geometry: BufferGeometry = object.geometry.clone()
      for (const name of ['position', 'normal', 'tangent']) {
        if (geometry.getAttribute(name)) geometry.setAttribute(name, toFloat(geometry.getAttribute(name)))
      }
      geometry.applyMatrix4(object.matrixWorld)
      if (object.matrixWorld.determinant() < 0) reverseWinding(geometry)
      geometry.translate(-centre.x, -centre.y, -centre.z).scale(scale, scale, scale)
      if (!geometry.getAttribute('normal')) geometry.computeVertexNormals()
      const count = geometry.getAttribute('position').count
      geometry.setAttribute('aPart', new BufferAttribute(new Float32Array(count * 2), 2))
      geometry.setAttribute('aPivot', new BufferAttribute(new Float32Array(count * 3), 3))
      geometry.computeBoundingSphere()
      geometry.boundingSphere!.radius *= 1.3
      const source = (Array.isArray(object.material) ? object.material[0] : object.material) as MeshStandardMaterial
      const map: Texture | null = source.map ?? null
      map?.updateMatrix()
      const material = new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: source.side,
        uniforms: {
          ...sharedUniforms,
          ...swim,
          uMap: { value: map },
          uHasMap: { value: map !== null },
          uUvTransform: { value: map?.matrix ?? new Matrix3() },
          uColor: { value: source.color },
        },
      })
      result.push({ geometry, material })
    })
    return result
  }, [scene, swim])

  useEffect(
    () => () =>
      parts.forEach(({ geometry, material }) => {
        geometry.dispose()
        material.dispose()
      }),
    [parts],
  )

  return (
    <>
      {parts.map(({ geometry, material }) => (
        <mesh key={geometry.uuid} geometry={geometry} material={material} />
      ))}
    </>
  )
}
