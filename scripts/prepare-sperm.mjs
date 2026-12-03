/**
 * Turns the downloaded "Animated Sperm Whale" (Anees Animates, CC BY 4.0) into the runtime
 * assets in public/models/sperm-whale/:
 *
 *   - three levels of detail (positions, normals, UVs, flipper weights taken from the rig)
 *   - an object-space normal map: the model plus its tangent-space wrinkles and scars
 *   - the original skin colour map at 2048 px
 *
 * The mesh is taken in its bind pose. The source clips only sway the tail and flippers by a few
 * degrees, so the site's own swimming wave moves it, like the other whales.
 *
 * Usage: node scripts/prepare-sperm.mjs <folder containing scene.gltf>
 */
import { NodeIO } from '@gltf-transform/core'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bakeSkin, readImage, simplify, smooth, writeGlb, writeImage } from './lib/whale-mesh.mjs'

const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/prepare-sperm.mjs <folder containing scene.gltf>')
  process.exit(1)
}
const out = fileURLToPath(new URL('../public/models/sperm-whale/', import.meta.url))
mkdirSync(out, { recursive: true })

/** Metres, snout to fluke tips: a staging choice, not a measurement of this animal. */
const LENGTH = 15
/** Joints of the rig that move the flippers, root to tip, and how much each one counts. */
const FLIPPER_JOINTS = { 'Bone.011.l.001_07': 0.25, 'Bone.012.l.001_08': 0.7, 'Bone.013.l_09': 1, 'Bone.011.r.001_010': 0.25, 'Bone.012.r.001_011': 0.7, 'Bone.013.r_012': 1 }

/* ---------------------------------------------------------------- read ---- */

const io = new NodeIO()
const json = await io.readAsJSON(join(source, 'scene.gltf'))
// The old specular-glossiness material is required by the file and not read here.
delete json.json.extensionsRequired
const root = (await io.readJSON(json)).getRoot()
const meshes = root.listMeshes()
const primitive = meshes[0]?.listPrimitives()[0]
if (meshes.length !== 1 || !primitive) throw new Error('expected a single skinned mesh')
const attribute = (name) => {
  const found = primitive.getAttribute(name)
  if (!found) throw new Error(`the mesh has no ${name}`)
  return found
}
const P = attribute('POSITION'), N = attribute('NORMAL'), T = attribute('TANGENT'), U = attribute('TEXCOORD_0')
const J = attribute('JOINTS_0'), W = attribute('WEIGHTS_0')
if (!primitive.getIndices()) throw new Error('the mesh has no indices')
const joints = root.listSkins()[0].listJoints().map((j) => FLIPPER_JOINTS[j.getName()] ?? 0)
if (joints.filter(Boolean).length !== Object.keys(FLIPPER_JOINTS).length) throw new Error('the flipper joints are not those expected')

const count = P.getCount()
const body = {
  positions: new Float32Array(count * 3), sourceNormals: new Float32Array(count * 3), tangents: new Float32Array(count * 4),
  uvs: new Float32Array(count * 2), flipper: new Float32Array(count * 2), indices: Uint32Array.from(primitive.getIndices().getArray()),
}
const v = [], j = [], w = []
for (let i = 0; i < count; i++) {
  body.positions.set(P.getElement(i, v).slice(0, 3), i * 3)
  body.sourceNormals.set(N.getElement(i, v).slice(0, 3), i * 3)
  body.tangents.set(T.getElement(i, v).slice(0, 4), i * 4)
  body.uvs.set(U.getElement(i, v).slice(0, 2), i * 2)
  J.getElement(i, j); W.getElement(i, w)
  body.flipper[i * 2] = j.reduce((sum, joint, k) => sum + w[k] * joints[joint], 0)
}

/* ----------------------------------------------------------- normalise ---- */

// The bind pose is already upright, head towards +z and symmetric in x.
const bounds = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]
for (let i = 0; i < body.positions.length; i++) {
  const b = bounds[i % 3]
  b[0] = Math.min(b[0], body.positions[i])
  b[1] = Math.max(b[1], body.positions[i])
}
const scale = LENGTH / (bounds[2][1] - bounds[2][0])
const centre = [(bounds[0][0] + bounds[0][1]) / 2, 0, (bounds[2][0] + bounds[2][1]) / 2]
// Body axis: middle of the trunk, measured on the midline a little ahead of mid length.
const band = [Infinity, -Infinity]
for (let i = 0; i < body.positions.length; i += 3) {
  const z = (body.positions[i + 2] - centre[2]) * scale
  const x = (body.positions[i] - centre[0]) * scale
  if (Math.abs(z - LENGTH * 0.08) < LENGTH * 0.016 && Math.abs(x) < LENGTH * 0.012) {
    band[0] = Math.min(band[0], body.positions[i + 1])
    band[1] = Math.max(band[1], body.positions[i + 1])
  }
}
if (!(band[1] > band[0])) throw new Error('no trunk found on the midline')
centre[1] = (band[0] + band[1]) / 2
for (let i = 0; i < body.positions.length; i++) body.positions[i] = (body.positions[i] - centre[i % 3]) * scale
// The rig's weights trail far into the head. Only what stands out from the flank may scull, or the
// two sides, turning opposite ways, would tear the midline.
for (let i = 0; i < count; i++) {
  const x = body.positions[i * 3]
  body.flipper[i * 2] = smooth(0.12, 0.95, body.flipper[i * 2]) * smooth(0.7, 1.1, Math.abs(x))
  body.flipper[i * 2 + 1] = Math.sign(x)
}

/* ------------------------------------------------------------ textures ---- */

const { albedoMap, normalMap } = bakeSkin([body], {
  colour: readImage(join(source, 'textures', 'Material_diffuse.jpeg')),
  relief: readImage(join(source, 'textures', 'Material_normal.png')),
  exposure: 1,
  // The white blaze on the belly read as a spot of glare.
  knee: 100,
  // Both flanks use the same islands of the source's atlas.
  mirrored: true,
})
writeImage(albedoMap, join(out, 'albedo.jpg'), 4)
writeImage(normalMap, join(out, 'normal.jpg'), 3)

/* ----------------------------------------------------- levels of detail ---- */

async function writeLevel(file, triangles, tolerance = 0.05, weights = [0.4, 0.4, 0.4, 0.8, 0.8]) {
  const skin = await simplify(body, triangles, tolerance, weights)
  await writeGlb(join(out, file), [['body', skin]])
  console.log(file, skin.indices.length / 3, 'triangles, skin error', skin.error.toFixed(5))
}

await writeLevel('lod0.glb', 70000)
await writeLevel('lod1.glb', 24000)
await writeLevel('lod2.glb', 7000, 0.3, [0.05, 0.05, 0.05, 0.3, 0.3])
copyFileSync(join(source, 'license.txt'), join(out, 'license.txt'))

/* ------------------------------------------------------------ landmarks ---- */

// Printed for src/scene/whale/anatomy.ts: half width and height of the back along the body.
for (const s of [0.04, 0.1, 0.19, 0.28, 0.4, 0.52, 0.64, 0.76, 0.86, 0.93]) {
  const z = LENGTH * (0.5 - s)
  let width = 0, top = -9, bottom = 9
  for (let i = 0; i < count; i++) {
    const [x, y] = [body.positions[i * 3], body.positions[i * 3 + 1]]
    if (Math.abs(body.positions[i * 3 + 2] - z) > 0.15) continue
    if (Math.abs(x) < 0.15) { top = Math.max(top, y); bottom = Math.min(bottom, y) }
    // Flippers are not trunk.
    if (body.flipper[i * 2] < 0.3) width = Math.max(width, Math.abs(x))
  }
  console.log('station', s, 'width', width.toFixed(2), 'top', top.toFixed(2), 'bottom', bottom.toFixed(2))
}
const extent = (name, test) => {
  const b = [[99, -99], [99, -99], [99, -99]]
  for (let i = 0; i < count; i++) {
    const p = body.positions.subarray(i * 3, i * 3 + 3)
    if (!test(p, i)) continue
    for (let k = 0; k < 3; k++) { b[k][0] = Math.min(b[k][0], p[k]); b[k][1] = Math.max(b[k][1], p[k]) }
  }
  console.log(name, b.map((r) => r.map((c) => c.toFixed(2)).join('..')).join('  '))
}
extent('all', () => true)
extent('flipper', (p, i) => p[0] > 0 && body.flipper[i * 2] > 0.5)
extent('flipper root', (p, i) => p[0] > 0 && body.flipper[i * 2] > 0.02 && body.flipper[i * 2] < 0.15)
extent('flukes', (p) => p[2] < -6.4)
extent('hump', (p) => Math.abs(p[0]) < 0.15 && p[2] > -4 && p[2] < -1 && p[1] > 0.5)
for (const z of [-1.5, -2, -2.2, -2.4, -2.6, -2.8, -3]) extent(`back at ${z}`, (p) => Math.abs(p[0]) < 0.1 && Math.abs(p[2] - z) < 0.08 && p[1] > 0)
console.log('heaviest flipper weight', Math.max(...body.flipper.filter((_, i) => i % 2 === 0)))
