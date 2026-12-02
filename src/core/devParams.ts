/**
 * Development-only URL switches used to reproduce a precise frame, e.g.
 * `?skip&shot=2&time=90&freeze`.
 */
const search = typeof window !== 'undefined' && import.meta.env.DEV ? new URLSearchParams(window.location.search) : null

const numberParam = (name: string) => (search?.has(name) ? Number(search.get(name)) : undefined)

export const devParams = {
  skip: search?.has('skip') ?? false,
  freeze: search?.has('freeze') ?? false,
  shot: numberParam('shot'),
  shotTime: numberParam('shotTime'),
  time: numberParam('time'),
  intro: numberParam('intro'),
  mode: search?.get('mode') ?? null,
  focus: search?.get('focus') ?? null,
  quality: search?.get('quality') ?? null,
  language: search?.get('lang') ?? null,
  overcast: search?.has('overcast') ?? false,
  /** Holds the surface camera this many metres above the water, to inspect the waterline. */
  dip: numberParam('dip'),
  /** Forces a frame rate readout in the corner. */
  fps: search?.has('fps') ?? false,
  clean: search?.has('clean') ?? false,
}
