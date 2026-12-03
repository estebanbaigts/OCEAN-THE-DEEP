/**
 * Development-only URL switches used to reproduce a precise frame, e.g.
 * `?skip&shot=2&time=90&freeze`.
 */
const search = typeof window !== 'undefined' && import.meta.env.DEV ? new URLSearchParams(window.location.search) : null

const numberParam = (name: string) => (search?.has(name) ? Number(search.get(name)) : undefined)

export const devParams = {
  skip: search?.has('skip') ?? false,
  freeze: (search?.has('freeze') || search?.has('feed')) ?? false,
  /** Holds the krill lunge this many seconds after the mouth starts to open (negative: approach). */
  feed: numberParam('feed'),
  shot: numberParam('shot'),
  shotTime: numberParam('shotTime'),
  time: numberParam('time'),
  intro: numberParam('intro'),
  zone: search?.get('zone') ?? null,
  /** Seconds already spent in the zone on arrival: how deep the Abyss dive is, where the humpback roll stands. */
  dive: numberParam('dive'),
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
