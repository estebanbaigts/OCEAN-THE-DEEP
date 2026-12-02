import type { Localised } from '../i18n/languages'

export interface Source {
  label: string
  url: string
}

export interface Fact {
  label: Localised
  value: Localised
  source: Source
}

export interface Species {
  id: string
  commonName: Localised
  scientificName: string
  facts: Fact[]
}

const NOAA: Source = { label: 'NOAA Fisheries', url: 'https://www.fisheries.noaa.gov/species/blue-whale' }
const NAMMCO: Source = { label: 'NAMMCO', url: 'https://nammco.no/blue-whale/' }
const HAZEN: Source = {
  label: 'Hazen, Friedlaender & Goldbogen, Science Advances, 2015',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4646804',
}

const fact = (source: Source, en: [string, string], fr: [string, string]): Fact => ({
  label: { en: en[0], fr: fr[0] },
  value: { en: en[1], fr: fr[1] },
  source,
})

export const BLUE_WHALE: Species = {
  id: 'blue-whale',
  commonName: { en: 'Blue whale', fr: 'Baleine bleue' },
  scientificName: 'Balaenoptera musculus',
  facts: [
    fact(NAMMCO, ['Average length', '24–28 m (Northern Hemisphere; larger in the south)'], ['Longueur moyenne', '24 à 28 m (hémisphère Nord ; plus grande au sud)']),
    fact(NAMMCO, ['Average weight', '50–150 tonnes (Northern Hemisphere)'], ['Masse moyenne', '50 à 150 tonnes (hémisphère Nord)']),
    fact(NOAA, ['Record scale', 'Up to 110 ft, about 33.5 m'], ['Record', 'Jusqu’à 110 pieds, environ 33,5 m']),
    fact(NOAA, ['Habitat', 'All oceans except the Arctic'], ['Habitat', 'Tous les océans sauf l’Arctique']),
    fact(NAMMCO, ['Diet', 'Almost exclusively krill'], ['Alimentation', 'Presque exclusivement du krill']),
    fact(NOAA, ['Behaviour', 'Filter feeds by swimming open-mouthed into krill swarms'], ['Comportement', 'Se nourrit en filtrant, nageant gueule ouverte dans les essaims de krill']),
    fact(HAZEN, ['Foraging depth', '41–310 m maximum per dive, in a tagging study off California'], ['Profondeur de chasse', '41 à 310 m au maximum par plongée, selon un suivi par balises au large de la Californie']),
    fact(NOAA, ['Lifespan', 'Estimated 80 to 90 years'], ['Longévité', 'Estimée entre 80 et 90 ans']),
    fact(NOAA, ['Status', 'Endangered under the US Endangered Species Act'], ['Statut', 'En danger selon la loi américaine sur les espèces menacées']),
  ],
}
