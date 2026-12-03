import type { Localised } from '../i18n/languages'

/** Every line of narration. Factual lines are backed by `data/species.ts`. */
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
  lunge: {
    en: 'Mouth wide open, it lunges into the krill, then strains the water out through its baleen.',
    fr: 'Gueule grande ouverte, elle fonce dans le krill, puis rejette l’eau à travers ses fanons.',
  },
  straining: {
    en: 'Mouth closed, its throat still swollen, it strains its catch through the baleen.',
    fr: 'Gueule refermée, la gorge encore gonflée, elle filtre sa prise à travers ses fanons.',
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
  giantsArrival: {
    en: 'Here, another giant rolls slowly over in the blue.',
    fr: 'Ici, un autre géant roule lentement sur lui-même, dans le bleu.',
  },
  giantsModel: {
    en: 'These humpbacks are modelled on one juvenile female. Adults grow larger.',
    fr: 'Ces baleines à bosse sont modelées d’après une seule femelle juvénile. Les adultes sont plus grands.',
  },
  // Sources: NAMMCO and NOAA Fisheries, listed in the species notes.
  giantsDiet: {
    en: 'Humpbacks feed mainly on krill and small schooling fish.',
    fr: 'Les baleines à bosse se nourrissent surtout de krill et de petits poissons vivant en bancs.',
  },
  giantsSong: {
    en: 'On the breeding grounds, humpbacks sing. A song can last up to half an hour.',
    fr: 'Sur les zones de reproduction, les baleines à bosse chantent. Un chant peut durer jusqu’à une demi-heure.',
  },
  giantsBubbles: {
    en: 'Some groups hunt together, drawing a curtain of bubbles around their prey.',
    fr: 'Certains groupes chassent ensemble, en dressant un rideau de bulles autour de leurs proies.',
  },
  giantsDive: {
    en: 'Their feeding dives seldom go deeper than 200 metres.',
    fr: 'Pour se nourrir, elles plongent rarement à plus de 200\u00a0mètres.',
  },
  dark: {
    en: 'Far below the blue, the light fades away.',
    fr: 'Loin sous le grand bleu, la lumière s’efface.',
  },
  // Source: NOAA Ocean Exploration, shown with the credits of the zone.
  glow: {
    en: 'In the water column, between 200 and 1,000 metres, 80 percent of animals make their own light.',
    fr: 'En pleine eau, entre 200 et 1\u202f000\u00a0mètres, 80\u00a0% des animaux produisent leur propre lumière.',
  },
  spermArrival: {
    en: 'Out of the dark comes a sperm whale.',
    fr: 'De l’obscurité surgit un cachalot.',
  },
  // Sources: NAMMCO, listed in the species notes. The clicks heard are synthesised.
  spermDive: {
    en: 'To feed, it typically dives to between 300 and 800 metres.',
    fr: 'Pour se nourrir, il plonge généralement entre 300 et 800\u00a0mètres.',
  },
  spermSquid: {
    en: 'It feeds mainly on deep-sea cephalopods, including giant squid.',
    fr: 'Il se nourrit principalement de céphalopodes des profondeurs, dont le calmar géant.',
  },
  clicks: {
    en: 'Down here, the sperm whale hunts with clicks, listening for its prey.',
    fr: 'Ici, le cachalot chasse à coups de clics, à l’écoute de ses proies.',
  },
  // Sources of the factual orca lines: NAMMCO and NOAA Fisheries, listed in the species notes.
  orcaFamily: {
    en: 'An orca family gathers around its oldest female.',
    fr: 'Une famille d’orques s’organise autour de sa femelle la plus âgée.',
  },
  orcaPlay: {
    en: 'Close beside her, a juvenile rolls over in the blue.',
    fr: 'Tout près d’elle, un jeune se retourne dans le bleu.',
  },
  orcaRise: {
    en: 'One after another, they head for the air.',
    fr: 'L’une après l’autre, elles montent chercher l’air.',
  },
  orcaDepth: {
    en: 'Orcas spend most of their time in the top 20 metres.',
    fr: 'Les orques passent l’essentiel de leur temps dans les 20 premiers mètres.',
  },
  orcaCulture: {
    en: 'How to hunt is learned. It is part of each group’s culture.',
    fr: 'La chasse s’apprend. Elle fait partie de la culture de chaque groupe.',
  },
  orcaSpy: {
    en: 'One of them stands upright, its head clear of the water.',
    fr: 'L’une d’elles se dresse à la verticale, la tête hors de l’eau.',
  },
  orcaDiet: {
    en: 'Fish, sharks, seals, other cetaceans: the orca’s diet is varied.',
    fr: 'Poissons, requins, phoques, autres cétacés\u00a0: le régime des orques est varié.',
  },
} satisfies Record<string, Localised>

export type LineId = keyof typeof LINES

/** One optional line per cinematic shot, in shot order. */
export const SHOT_LINES: (LineId | null)[] = ['arrival', 'reveal', 'calf', 'krill', null, 'flukes', 'recovery', null]
export const GIANTS_SHOT_LINES: (LineId | null)[] = ['giantsArrival', 'giantsModel', null, 'giantsDiet', 'giantsSong', 'giantsBubbles', 'giantsDive', null]
export const ABYSS_SHOT_LINES: (LineId | null)[] = ['dark', 'spermArrival', 'spermDive', 'glow', 'clicks', null, 'spermSquid', null, null]

export const ORCA_SHOT_LINES: (LineId | null)[] = ['orcaFamily', 'orcaPlay', 'orcaRise', null, 'orcaDepth', 'orcaCulture', 'orcaSpy', 'orcaDiet', null]

export const TITLE = { main: 'OCEAN', sub: 'THE DEEP' }
