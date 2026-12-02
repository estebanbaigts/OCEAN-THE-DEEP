export interface Source {
  label: string
  url: string
}

export interface Fact {
  label: string
  value: string
  source: Source
}

export interface Species {
  id: string
  commonName: string
  scientificName: string
  facts: Fact[]
}

const NOAA: Source = { label: 'NOAA Fisheries', url: 'https://www.fisheries.noaa.gov/species/blue-whale' }
const NAMMCO: Source = { label: 'NAMMCO', url: 'https://nammco.no/blue-whale/' }
const HAZEN: Source = {
  label: 'Hazen, Friedlaender & Goldbogen, Science Advances, 2015',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4646804',
}

export const BLUE_WHALE: Species = {
  id: 'blue-whale',
  commonName: 'Blue whale',
  scientificName: 'Balaenoptera musculus',
  facts: [
    { label: 'Average length', value: '24–28 m (Northern Hemisphere; larger in the south)', source: NAMMCO },
    { label: 'Average weight', value: '50–150 tonnes (Northern Hemisphere)', source: NAMMCO },
    { label: 'Record scale', value: 'Up to 110 ft, about 33.5 m', source: NOAA },
    { label: 'Habitat', value: 'All oceans except the Arctic', source: NOAA },
    { label: 'Diet', value: 'Almost exclusively krill', source: NAMMCO },
    { label: 'Behaviour', value: 'Filter feeds by swimming open-mouthed into krill swarms', source: NOAA },
    { label: 'Foraging depth', value: '41–310 m maximum per dive, in a tagging study off California', source: HAZEN },
    { label: 'Lifespan', value: 'Estimated 80 to 90 years', source: NOAA },
    { label: 'Status', value: 'Endangered under the US Endangered Species Act', source: NOAA },
  ],
}
