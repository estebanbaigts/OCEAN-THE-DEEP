type Link = [name: string, url: string]

const DIGITAL_LIFE: Link = ['DigitalLife3D', 'https://sketchfab.com/DigitalLife3D']
const CC_BY_NC: Link = ['CC BY-NC 4.0', 'http://creativecommons.org/licenses/by-nc/4.0/']

/**
 * Landmarks of each whale mesh in its own frame: +z towards the head, +y up,
 * metres at scale 1.
 */
export interface WhaleModel {
  /** Folder of the prepared assets under public/models/. */
  folder: string
  /** Sketchfab title and page, for the attribution the licence requires. */
  title: string
  url: string
  author: Link
  licence: Link
  length: number
  /** Radius of the capsule used for picking and for keeping cameras out. */
  radius: number
  blowhole: { y: number; z: number }
  /** Shoulder joint about which each flipper sculls; swing and resting bias in radians. */
  flipper: { x: number; y: number; z: number; swing: number; bias: number }
  /**
   * The flukes pitch about a hinge at height `y`, `hinge` metres in front of the tail tip, easing in
   * over `ramp`. Their trailing edge spans `halfSpan` each side, `inset` from the tip, swept by `sweep`.
   */
  fluke: { y: number; hinge: number; ramp: number; halfSpan: number; inset: number; sweep: number }
  /** Metres between the body axis and the sea while breathing. */
  breathDepth: number
  /** Whether both flanks share one half of the normal map. */
  mirroredUv: boolean
  /** Strength of the sun's glint on the skin in open air. */
  wetGlint: number
  /** Strength of the glint under water, when not the usual one. */
  gloss?: number
  /** Station (0 snout, 1 tail), half width and height of the back. */
  profile: [s: number, width: number, top: number][]
  dorsal: { y: number; z: number; width: number }
}

/** DigitalLife3D "Model 93A". */
export const BLUE_MODEL: WhaleModel = {
  folder: 'blue-whale',
  title: 'Model 93A',
  url: 'https://sketchfab.com/3d-models/model-93a-blue-whale-mesh-51a1e06a393b4817bf5cdbc484a4cddc',
  author: DIGITAL_LIFE,
  licence: CC_BY_NC,
  length: 25,
  radius: 2.1,
  blowhole: { y: 1.55, z: 7.75 },
  flipper: { x: 1.55, y: -0.8, z: 4.6, swing: 0.14, bias: -0.03 },
  fluke: { y: 0, hinge: 1.4, ramp: 1.5, halfSpan: 3.2, inset: 0.35, sweep: 0.5 },
  breathDepth: 0.7,
  mirroredUv: true,
  wetGlint: 2.6,
  profile: [
    [0.04, 0.75, 0.55], [0.1, 1.2, 0.85], [0.19, 1.45, 1.5], [0.28, 1.55, 1.6], [0.4, 1.6, 1.65],
    [0.52, 1.35, 1.5], [0.64, 1.0, 1.2], [0.76, 0.65, 1.05], [0.86, 0.35, 0.65], [0.93, 0.25, 0.35],
  ],
  dorsal: { y: 2.05, z: -6.4, width: 0.3 },
}

/** DigitalLife3D "Model 102A", a juvenile female. Landmarks printed by scripts/prepare-humpback.mjs. */
export const HUMPBACK_MODEL: WhaleModel = {
  folder: 'humpback-whale',
  title: 'Model 102A',
  url: 'https://sketchfab.com/3d-models/model-102a-juvenile-humpback-whale-c1a4b0acee8c457ea23a32b029c7ac06',
  author: DIGITAL_LIFE,
  licence: CC_BY_NC,
  length: 10,
  radius: 1.05,
  blowhole: { y: 0.9, z: 3.35 },
  flipper: { x: 0.95, y: -0.22, z: 1.55, swing: 0.2, bias: -0.06 },
  fluke: { y: 0.32, hinge: 1.25, ramp: 0.8, halfSpan: 1.4, inset: 0.12, sweep: 0.3 },
  breathDepth: 0.75,
  mirroredUv: false,
  // The smooth dark flank turned a full glint into what read as a white patch.
  wetGlint: 0.5,
  profile: [
    [0.04, 0.4, 0.59], [0.1, 0.57, 0.76], [0.19, 0.78, 0.89], [0.28, 0.92, 0.96], [0.4, 0.98, 0.99],
    [0.52, 0.83, 1.01], [0.64, 0.53, 1.08], [0.76, 0.29, 0.83], [0.86, 0.26, 0.71], [0.93, 0.18, 0.5],
  ],
  dorsal: { y: 1.1, z: -1.3, width: 0.15 },
}

/** Anees Animates "Animated Sperm Whale", in its bind pose. Landmarks printed by scripts/prepare-sperm.mjs. */
export const SPERM_MODEL: WhaleModel = {
  folder: 'sperm-whale',
  title: 'Animated Sperm Whale',
  url: 'https://sketchfab.com/3d-models/animated-sperm-whale-3076676b30294c119ec2065c3bf3dc47',
  author: ['Anees Animates', 'https://sketchfab.com/AneesAnimates'],
  licence: ['CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'],
  length: 15,
  radius: 1.4,
  blowhole: { y: 1.1, z: 7.1 },
  flipper: { x: 1.1, y: -0.65, z: 2.65, swing: 0.13, bias: 0 },
  fluke: { y: -0.65, hinge: 1.5, ramp: 0.9, halfSpan: 1.65, inset: 0.15, sweep: 0.5 },
  breathDepth: 0.9,
  mirroredUv: true,
  wetGlint: 0.5,
  profile: [
    [0.04, 0.82, 1.12], [0.1, 0.96, 1.16], [0.19, 1.18, 1.21], [0.28, 1.31, 1.17], [0.4, 1.28, 1.2],
    [0.52, 1.28, 1.15], [0.64, 1.08, 0.88], [0.76, 0.81, 0.51], [0.86, 0.5, 0.0], [0.93, 0.25, -0.43],
  ],
  dorsal: { y: 1.18, z: -1.5, width: 0.2 },
}

/** Lippanen "Orca Killer Whale". Landmarks measured by scripts/prepare-orca.mjs. */
export const ORCA_MODEL: WhaleModel = {
  folder: 'orca',
  title: 'Orca Killer Whale',
  url: 'https://sketchfab.com/3d-models/orca-killer-whale-7c01c438ff03401d8e77127154c041c7',
  author: ['Lippanen', 'https://sketchfab.com/jaakko.itapalo.edu'],
  licence: ['CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'],
  length: 6,
  radius: 0.7,
  blowhole: { y: 0.55, z: 1.75 },
  flipper: { x: 0.6, y: -0.38, z: 1.6, swing: 0.1, bias: 0 },
  fluke: { y: -0.33, hinge: 0.75, ramp: 0.45, halfSpan: 0.8, inset: 0.1, sweep: 0.3 },
  breathDepth: 0.4,
  mirroredUv: false,
  // Black skin shows every highlight: a strong one looks like moulded plastic.
  wetGlint: 0.35,
  gloss: 0.1,
  profile: [
    [0.04, 0.27, 0.18], [0.12, 0.4, 0.35], [0.24, 0.68, 0.6], [0.38, 0.65, 0.66],
    [0.52, 0.6, 0.66], [0.66, 0.45, 0.43], [0.8, 0.23, 0.07], [0.92, 0.12, -0.17],
  ],
  dorsal: { y: 1.5, z: 0.35, width: 0.15 },
}

export const MODELS = [BLUE_MODEL, HUMPBACK_MODEL, SPERM_MODEL, ORCA_MODEL]
