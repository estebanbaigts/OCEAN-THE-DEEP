/**
 * Turns the downloaded "Orca Killer Whale" (Lippanen, CC BY 4.0) into the runtime assets in
 * public/models/orca/:
 *
 *   - three levels of detail (positions, normals, UVs, flipper weights taken from the shape)
 *   - an object-space normal map: the model plus its tangent-space relief
 *   - the skin colour map at 2048 px, its pink tints repainted: black under the flippers,
 *     pale grey under the flukes and the chin; the eyes darkened
 *
 * Usage: node scripts/prepare-orca.mjs <folder containing scene.gltf>
 */
import { NodeIO } from '@gltf-transform/core'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bakeSkin, readImage, simplify, SIZE, smooth, writeGlb, writeImage } from './lib/whale-mesh.mjs'

const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/prepare-orca.mjs <folder containing scene.gltf>')
  process.exit(1)
}
const out = fileURLToPath(new URL('../public/models/orca/', import.meta.url))
mkdirSync(out, { recursive: true })

/** Metres, snout to fluke tips, of the model at scale 1: a staging choice for an adult. */
const LENGTH = 6

/* ---------------------------------------------------------------- read ---- */

const document = await new NodeIO().read(join(source, 'scene.gltf'))
const nodes = document.getRoot().listNodes().filter((n) => n.getMesh())
const primitive = nodes[0]?.getMesh().listPrimitives()[0]
if (nodes.length !== 1 || !primitive) throw new Error('expected a single mesh')
const attribute = (name) => {
  const found = primitive.getAttribute(name)
  if (!found) throw new Error(`the mesh has no ${name}`)
  return found
}
const P = attribute('POSITION'), N = attribute('NORMAL'), T = attribute('TANGENT'), U = attribute('TEXCOORD_0')
if (!primitive.getIndices()) throw new Error('the mesh has no indices')
// The node only moves the mesh: normals and tangents need no turning.
const m = nodes[0].getWorldMatrix()
if ([m[0] - 1, m[5] - 1, m[10] - 1, m[1], m[2], m[6]].some((e) => Math.abs(e) > 1e-6)) throw new Error('the mesh is turned or scaled')

const count = P.getCount()
const body = {
  positions: new Float32Array(count * 3), sourceNormals: new Float32Array(count * 3), tangents: new Float32Array(count * 4),
  uvs: new Float32Array(count * 2), flipper: new Float32Array(count * 2), indices: Uint32Array.from(primitive.getIndices().getArray()),
}
const v = []
for (let i = 0; i < count; i++) {
  body.positions.set(P.getElement(i, v).slice(0, 3), i * 3)
  body.sourceNormals.set(N.getElement(i, v).slice(0, 3), i * 3)
  body.tangents.set(T.getElement(i, v).slice(0, 4), i * 4)
  body.uvs.set(U.getElement(i, v).slice(0, 2), i * 2)
}

/* ----------------------------------------------------------- normalise ---- */

// The export is already upright, head towards +z and symmetric in x.
const bounds = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]
for (let i = 0; i < body.positions.length; i++) {
  const b = bounds[i % 3]
  b[0] = Math.min(b[0], body.positions[i])
  b[1] = Math.max(b[1], body.positions[i])
}
const scale = LENGTH / (bounds[2][1] - bounds[2][0])
const centre = [(bounds[0][0] + bounds[0][1]) / 2, 0, (bounds[2][0] + bounds[2][1]) / 2]
// Body axis: middle of the trunk, measured on the midline behind the head, ahead of the dorsal fin.
const band = [Infinity, -Infinity]
for (let i = 0; i < body.positions.length; i += 3) {
  const z = (body.positions[i + 2] - centre[2]) * scale
  const x = (body.positions[i] - centre[0]) * scale
  if (Math.abs(z - LENGTH * 0.29) < LENGTH * 0.04 && Math.abs(x) < LENGTH * 0.025) {
    band[0] = Math.min(band[0], body.positions[i + 1])
    band[1] = Math.max(band[1], body.positions[i + 1])
  }
}
if (!(band[1] > band[0])) throw new Error('no trunk found on the midline')
centre[1] = (band[0] + band[1]) / 2
for (let i = 0; i < body.positions.length; i++) body.positions[i] = (body.positions[i] - centre[i % 3]) * scale

/** Whether a point, in metres, belongs to a pectoral flipper or its root. */
const onFlipper = ([x, y, z]) => Math.abs(x) > 0.4 && y < -0.12 && z > 0.5 && z < 2.2
// No rig: whatever stands out from the lower flank sculls, more and more towards the tip.
for (let i = 0; i < count; i++) {
  const p = body.positions.subarray(i * 3, i * 3 + 3)
  const inRange = p[2] > 0.5 && p[2] < 2.2 && p[1] < -0.2
  body.flipper[i * 2] = inRange ? smooth(0.55, 1.05, Math.abs(p[0])) : 0
  body.flipper[i * 2 + 1] = Math.sign(p[0])
}

/* ------------------------------------------------------------ textures ---- */

/** The source tints the undersides pink, which reads as a toy. The mouth, far redder, is left alone. */
function paint([r, g, b], position) {
  const pink = smooth(8, 22, r - g) * (1 - smooth(70, 90, r - g)) * smooth(90, 140, g)
  const pale = onFlipper(position) ? 22 : Math.min(g, 176)
  // Pure black shows no shape at all under water.
  return [r, g, b].map((c) => Math.round(Math.max(18, c + (pale - c) * pink)))
}

const { albedoMap, normalMap } = bakeSkin([body], {
  colour: readImage(join(source, 'textures', 'MT_Orca_baseColor.png')),
  relief: readImage(join(source, 'textures', 'MT_Orca_normal.png')),
  exposure: 0.85,
  paint,
})
// The eyeballs, in a corner of the atlas, come with a white and a green iris: an orca's eye reads dark.
for (let y = Math.floor(0.155 * SIZE); y < 0.37 * SIZE; y++) {
  for (let x = Math.floor(0.9 * SIZE); x < SIZE; x++) for (let k = 0; k < 3; k++) albedoMap[(y * SIZE + x) * 3 + k] *= 0.15
}
writeImage(albedoMap, join(out, 'albedo.jpg'), 3)
writeImage(normalMap, join(out, 'normal.jpg'), 3)

/* ----------------------------------------------------- levels of detail ---- */

async function writeLevel(file, triangles, tolerance = 0.05, weights = [0.4, 0.4, 0.4, 0.8, 0.8]) {
  const skin = await simplify(body, triangles, tolerance, weights)
  await writeGlb(join(out, file), [['body', skin]])
  console.log(file, skin.indices.length / 3, 'triangles, skin error', skin.error.toFixed(5))
}

await writeLevel('lod0.glb', body.indices.length / 3)
await writeLevel('lod1.glb', 11000)
await writeLevel('lod2.glb', 4000, 0.3, [0.05, 0.05, 0.05, 0.3, 0.3])
copyFileSync(join(source, 'license.txt'), join(out, 'license.txt'))

/* ------------------------------------------------------------ landmarks ---- */

// Printed for src/scene/whale/anatomy.ts: half width and height of the back along the body.
for (const s of [0.04, 0.12, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92]) {
  const z = LENGTH * (0.5 - s)
  let width = 0, top = -9, bottom = 9
  for (let i = 0; i < count; i++) {
    const [x, y] = [body.positions[i * 3], body.positions[i * 3 + 1]]
    if (Math.abs(body.positions[i * 3 + 2] - z) > 0.12) continue
    if (Math.abs(x) < 0.12) { top = Math.max(top, y); bottom = Math.min(bottom, y) }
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
extent('flipper root', (p, i) => p[0] > 0 && body.flipper[i * 2] > 0.02 && body.flipper[i * 2] < 0.2)
extent('flukes', (p) => p[2] < -2.55)
extent('dorsal tip', (p) => p[1] > 1.4)
for (const z of [1.9, 1.8, 1.7]) extent(`crown at ${z}`, (p) => Math.abs(p[0]) < 0.2 && Math.abs(p[2] - z) < 0.1 && p[1] > 0)
