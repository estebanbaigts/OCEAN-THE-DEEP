import { DataTexture, FloatType, Matrix4, RGBAFormat, Vector2, Vector3, Vector4, type Texture } from 'three'
import { SUN_DIRECTION } from '../core/world'

function flat() {
  const texture = new DataTexture(new Float32Array(4), 1, 1, RGBAFormat, FloatType)
  texture.needsUpdate = true
  return texture
}

const still = flat()

/** Uniform objects shared by reference between every material: update once, applies everywhere. */
export const sharedUniforms = {
  uTime: { value: 0 },
  /** Height in pixels of the image being rendered, which sizes every point sprite. */
  uPointHeight: { value: 800 },
  uSunDir: { value: SUN_DIRECTION },
  uOceanDisp0: { value: still as Texture },
  uOceanDisp1: { value: still as Texture },
  uOceanDisp2: { value: still as Texture },
  uOceanDeriv0: { value: still as Texture },
  uOceanDeriv1: { value: still as Texture },
  uOceanDeriv2: { value: still as Texture },
  uPatch: { value: new Vector3(263, 47, 9.7) },
  uCaustics: { value: still as Texture },
  /** Surfacing animal: x, z, heading and how much of it is breaking the surface. */
  uWake: { value: new Vector4() },
  /** Rings left by impacts: x, z, birth time, amplitude. */
  uRipples: { value: Array.from({ length: 16 }, () => new Vector4(0, 0, -100, 0)) },
  uSkyMap: { value: still as Texture },
  uOvercastMap: { value: still as Texture },
  /** 1 under a clear sky, 0 under a closed overcast; tweened when the weather changes. */
  uSunshine: { value: 1 },
  /** The submerged world as seen from above, for looking down through the surface. */
  uRefraction: { value: still as Texture },
  uRefractionDepth: { value: still as Texture },
  uInverseViewProjection: { value: new Matrix4() },
  uResolution: { value: new Vector2(1, 1) },
  /** 1 while the refraction buffers are being refreshed. */
  uSeeThrough: { value: 0 },
  /** Whale positions (xyz) and half lengths (w), so that other life can make way. */
  uWhales: { value: Array.from({ length: 5 }, () => new Vector4(0, -500, 0, 0)) },
}
