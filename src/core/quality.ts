export type QualityTier = 'low' | 'medium' | 'high'

export interface QualitySettings {
  maxDpr: number
  particles: number
  fish: number
  shaftSteps: number
  bodySegments: [along: number, around: number]
  surfaceSegments: number
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  low: { maxDpr: 1, particles: 2500, fish: 220, shaftSteps: 12, bodySegments: [180, 160], surfaceSegments: 128 },
  medium: { maxDpr: 1.35, particles: 5000, fish: 420, shaftSteps: 20, bodySegments: [260, 256], surfaceSegments: 200 },
  high: { maxDpr: 1.75, particles: 9000, fish: 700, shaftSteps: 32, bodySegments: [340, 360], surfaceSegments: 280 },
}

/** Coarse first guess from device hints; the user can override it in the interface. */
export function detectQuality(): QualityTier {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return 'medium'
  const cores = navigator.hardwareConcurrency ?? 4
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false
  if (coarsePointer || cores <= 4) return 'low'
  return cores >= 10 ? 'high' : 'medium'
}
