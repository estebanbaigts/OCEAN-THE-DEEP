/**
 * Landmarks of the blue whale mesh (DigitalLife3D "Model 93A") in its own
 * frame: +z towards the head, +y up, metres at scale 1.
 */
export const BODY_LENGTH = 25
export const BLOWHOLE = { y: 1.55, z: 7.75 } as const
export const EYE = { x: 1.53, y: 0.17, z: 7.08 } as const
/** Shoulder joint about which each flipper sculls. */
export const FLIPPER_ROOT = { x: 1.55, y: -0.8, z: 4.6 } as const
/** The flukes pitch about a hinge this far in front of the tail tip. */
export const FLUKE_HINGE = 1.4
/** Radius of the capsule used for picking and for keeping cameras out. */
export const BODY_RADIUS = 2.1
