import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { devParams } from '../core/devParams'
import { useExperience } from '../core/store'
import { world } from '../core/world'
import { resetWorld } from '../shaders/uniforms'
import { ZONES, type ZoneId } from './environments/zones'

/** Mounted beside a zone once its assets have arrived: reports when it has been drawn, and clears up after it. */
export function ZoneWatch({ zone }: { zone: ZoneId }) {
  const frames = useRef(0)
  useFrame(() => {
    // Under reduced motion the dive is skipped: the Abyss is entered at its floor. A synced film keeps its
    // arrival time, or it would open on any shot under the first line of narration.
    if (frames.current === 0) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      world.arrivedAt = calm && !ZONES[zone].synced ? -Infinity : world.time - (devParams.dive ?? 0)
    }
    // Two images drawn first, so that shaders compile while the veil is still down.
    if (++frames.current === 3) useExperience.getState().reportReady(zone)
  })
  useEffect(
    () => () => {
      // Not on the remount that React's strict mode performs in development.
      if (useExperience.getState().zone !== zone) resetWorld()
    },
    [zone],
  )
  return null
}
