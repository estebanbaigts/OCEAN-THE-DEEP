import { cascades, CHOPPINESS, dominantModes, initialSpectrum, sampleModes, type Mode, type SeaSample } from './spectrum'

export const SEEDS = [101, 202, 303]

let modes: Mode[] | null = null
const sample: SeaSample = { height: 0, dx: 0, dz: 0 }

/** The strongest swell and wind waves: the same two tiles the shaders use for the waterline. */
function seaModes() {
  if (!modes) {
    const bands = cascades(3)
    modes = [96, 64].flatMap((count, i) => dominantModes(initialSpectrum(256, bands[i], SEEDS[i]), 256, bands[i].patch, count))
  }
  return modes
}

/** Height of the sea above a point, following the GPU surface closely enough to float on it. */
export function seaHeight(x: number, z: number, time: number): number {
  sampleModes(seaModes(), x, z, time, sample)
  // The water also moves sideways: look up the parcel that ends up above this point.
  return sampleModes(seaModes(), x - sample.dx * CHOPPINESS, z - sample.dz * CHOPPINESS, time, sample).height
}
