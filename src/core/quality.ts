export type QualityTier = 'low' | 'medium' | 'high'

export interface QualitySettings {
  /** Cap on the device pixel ratio of the canvas. */
  maxDpr: number
  /** Multisampling of the scene buffer. */
  samples: number
  /** Resolution of each ocean wave cascade (power of two) and number of cascades. */
  oceanResolution: number
  oceanCascades: 2 | 3
  surfaceSegments: number
  causticResolution: number
  /** Frames between two caustic updates. */
  causticInterval: number
  shaftScale: number
  shaftSteps: number
  particles: number
  fish: number
  krill: number
  jellyfish: number
  /** Distances, in body lengths, beyond which a whale drops to a lighter mesh. */
  lodDistances: [near: number, far: number]
  textureSuffix: '' | '-1k'
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  low: {
    maxDpr: 1.35, samples: 0, oceanResolution: 128, oceanCascades: 2, surfaceSegments: 128,
    causticResolution: 256, causticInterval: 3, shaftScale: 0.3, shaftSteps: 14,
    particles: 1800, fish: 420, krill: 900, jellyfish: 14, lodDistances: [1.2, 3.5], textureSuffix: '-1k',
  },
  medium: {
    maxDpr: 1.5, samples: 2, oceanResolution: 256, oceanCascades: 3, surfaceSegments: 200,
    causticResolution: 512, causticInterval: 2, shaftScale: 0.5, shaftSteps: 18,
    particles: 4500, fish: 1100, krill: 2600, jellyfish: 30, lodDistances: [2.2, 5.5], textureSuffix: '',
  },
  high: {
    maxDpr: 1.6, samples: 2, oceanResolution: 256, oceanCascades: 3, surfaceSegments: 288,
    causticResolution: 512, causticInterval: 1, shaftScale: 0.5, shaftSteps: 28,
    particles: 8000, fish: 2000, krill: 5000, jellyfish: 46, lodDistances: [3.2, 7.5], textureSuffix: '',
  },
}

export const lowerTier = (tier: QualityTier): QualityTier => (tier === 'high' ? 'medium' : 'low')

/** Coarse first guess from device hints; the governor and the user can correct it. */
export function detectQuality(): QualityTier {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return 'medium'
  const cores = navigator.hardwareConcurrency ?? 4
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false
  if (touch || cores <= 4) return 'low'
  return cores >= 12 ? 'high' : 'medium'
}
