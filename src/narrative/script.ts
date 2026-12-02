import type { Localised } from '../i18n/languages'

/**
 * Every line of narration, with the identifier under which its voice recording is
 * looked up (`public/audio/voice/<language>/<id>.mp3`). Factual lines are backed
 * by `data/species.ts`.
 */
export const LINES = {
  arrival: {
    en: 'Somewhere beneath the surface, a giant is moving.',
    fr: 'Quelque part sous la surface, un géant se déplace.',
  },
  reveal: {
    en: 'The blue whale. The largest animal ever known to have lived on Earth.',
    fr: 'La baleine bleue. Le plus grand animal connu à avoir jamais vécu sur Terre.',
  },
  calf: {
    en: 'At her side, a calf keeps pace.',
    fr: 'À ses côtés, son baleineau suit le rythme.',
  },
  krill: {
    en: 'Its diet is almost exclusively krill, among the smallest of prey.',
    fr: 'Elle se nourrit presque exclusivement de krill, l’une des plus petites proies qui soient.',
  },
  flukes: {
    en: 'Each slow stroke of the flukes carries her further into the blue.',
    fr: 'Chaque lent battement de sa caudale la porte plus loin dans le bleu.',
  },
  recovery: {
    en: 'Whaling greatly reduced their numbers. Today they are rising again.',
    fr: 'La chasse a décimé leurs populations. Aujourd’hui, elles remontent peu à peu.',
  },
  breath: {
    en: 'Then, one by one, they must return to the air.',
    fr: 'Puis, tôt ou tard, il faut remonter respirer.',
  },
} satisfies Record<string, Localised>

export type LineId = keyof typeof LINES

/** One optional line per cinematic shot, in shot order. */
export const SHOT_LINES: (LineId | null)[] = ['arrival', 'reveal', 'calf', 'krill', null, 'flukes', 'recovery', null]

export const TITLE = { main: 'OCEAN', sub: 'THE DEEP' }
