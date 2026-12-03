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
    fact(NAMMCO, ['Average length', '24–28 m (Northern Hemisphere; larger in the south)'], ['Longueur moyenne', '24 à 28\u00a0m (hémisphère Nord\u00a0; plus grande au sud)']),
    fact(NAMMCO, ['Average weight', '50–150 tonnes (Northern Hemisphere)'], ['Masse moyenne', '50 à 150\u00a0tonnes (hémisphère Nord)']),
    fact(NOAA, ['Record scale', 'Up to 110 ft, about 33.5 m'], ['Record', 'Jusqu’à 110\u00a0pieds, environ 33,5\u00a0m']),
    fact(NOAA, ['Habitat', 'All oceans except the Arctic'], ['Habitat', 'Tous les océans sauf l’Arctique']),
    fact(NAMMCO, ['Diet', 'Almost exclusively krill'], ['Alimentation', 'Presque exclusivement du krill']),
    fact(NOAA, ['Behaviour', 'Filter feeds by swimming open-mouthed into krill swarms'], ['Comportement', 'Se nourrit en filtrant, nageant gueule ouverte dans les essaims de krill']),
    fact(HAZEN, ['Foraging depth', '41–310 m maximum per dive, in a tagging study off California'], ['Profondeur de chasse', '41 à 310\u00a0m au maximum par plongée, selon un suivi par balises au large de la Californie']),
    fact(NOAA, ['Lifespan', 'Estimated 80 to 90 years'], ['Longévité', 'Estimée entre 80 et 90\u00a0ans']),
    fact(NOAA, ['Status', 'Endangered under the US Endangered Species Act'], ['Statut', 'En danger selon la loi américaine sur les espèces menacées']),
  ],
}

const NOAA_HUMPBACK: Source = { label: 'NOAA Fisheries', url: 'https://www.fisheries.noaa.gov/species/humpback-whale' }
const NAMMCO_HUMPBACK: Source = { label: 'NAMMCO', url: 'https://nammco.no/humpback-whale/' }

export const HUMPBACK_WHALE: Species = {
  id: 'humpback-whale',
  commonName: { en: 'Humpback whale', fr: 'Baleine à bosse' },
  scientificName: 'Megaptera novaeangliae',
  facts: [
    fact(NAMMCO_HUMPBACK, ['Length', 'Typically 14–15 m; up to about 17 m'], ['Longueur', 'Généralement 14 à 15\u00a0m\u00a0; jusqu’à environ 17\u00a0m']),
    fact(NAMMCO_HUMPBACK, ['Maximum weight', 'About 36 tonnes'], ['Masse maximale', 'Environ 36\u00a0tonnes']),
    fact(NOAA_HUMPBACK, ['Habitat', 'All the world’s major oceans'], ['Habitat', 'Tous les grands océans du globe']),
    fact(NAMMCO_HUMPBACK, ['Diet', 'Mainly krill and small schooling fish'], ['Alimentation', 'Surtout du krill et de petits poissons vivant en bancs']),
    fact(NOAA_HUMPBACK, ['Hunting', 'Some groups corral prey with curtains of air bubbles'], ['Chasse', 'Certains groupes rassemblent leurs proies avec des rideaux de bulles']),
    fact(NAMMCO_HUMPBACK, ['Song', 'Complex songs, mainly on breeding grounds, lasting up to 30 minutes'], ['Chant', 'Des chants complexes, surtout sur les zones de reproduction, qui durent jusqu’à 30\u00a0minutes']),
    fact(NAMMCO_HUMPBACK, ['Dive depth', 'Feeding dives seldom exceed 200 m; deepest recorded 616 m'], ['Profondeur de plongée', 'Rarement plus de 200\u00a0m pour se nourrir\u00a0; record enregistré de 616\u00a0m']),
    fact(NAMMCO_HUMPBACK, ['Lifespan', 'Up to about 70 years (NOAA gives about 80 to 90)'], ['Longévité', 'Jusqu’à environ 70\u00a0ans (environ 80 à 90\u00a0ans selon la NOAA)']),
    fact(NAMMCO_HUMPBACK, ['Status', 'Least Concern on the IUCN Red List (global, 2018; Europe, 2023)'], ['Statut', 'Préoccupation mineure sur la liste rouge de l’UICN (monde, 2018\u00a0; Europe, 2023)']),
  ],
}

const NOAA_SPERM: Source = { label: 'NOAA Fisheries', url: 'https://www.fisheries.noaa.gov/species/sperm-whale' }
const NAMMCO_SPERM: Source = { label: 'NAMMCO', url: 'https://nammco.no/sperm-whale/' }

export const SPERM_WHALE: Species = {
  id: 'sperm-whale',
  commonName: { en: 'Sperm whale', fr: 'Grand cachalot' },
  scientificName: 'Physeter macrocephalus',
  facts: [
    fact(NAMMCO_SPERM, ['Average length', 'Males about 16 m; females about 11 m'], ['Longueur moyenne', 'Environ 16\u00a0m pour les mâles\u00a0; 11\u00a0m pour les femelles']),
    fact(NAMMCO_SPERM, ['Average weight', 'Males about 45 tonnes; females about 15 tonnes'], ['Masse moyenne', 'Environ 45\u00a0tonnes pour les mâles\u00a0; 15\u00a0tonnes pour les femelles']),
    fact(NAMMCO_SPERM, ['Habitat', 'Almost all oceans, typically in waters more than 1,000 m deep'], ['Habitat', 'Presque tous les océans, généralement là où le fond dépasse 1\u202f000\u00a0m']),
    fact(NAMMCO_SPERM, ['Diet', 'Primarily deep-sea cephalopods, including giant squid'], ['Alimentation', 'Principalement des céphalopodes des profondeurs, dont le calmar géant']),
    fact(NAMMCO_SPERM, ['Echolocation', 'Uses clicks to search for and home in on prey'], ['Écholocation', 'Émet des clics pour chercher ses proies et les localiser']),
    fact(NOAA_SPERM, ['Social life', 'On average, 12 females and their young form a social unit'], ['Vie sociale', 'En moyenne, 12 femelles et leurs jeunes forment une unité sociale']),
    fact(NAMMCO_SPERM, ['Dive depth', 'Feeding dives typically 300–800 m; up to 2 km and over an hour'], ['Profondeur de plongée', 'Généralement 300 à 800\u00a0m pour se nourrir\u00a0; jusqu’à 2\u00a0km, pendant plus d’une heure']),
    fact(NAMMCO_SPERM, ['Lifespan', 'Around 70 years or more (NOAA gives up to 60)'], ['Longévité', 'Environ 70\u00a0ans ou plus (jusqu’à 60\u00a0ans selon la NOAA)']),
    fact(NAMMCO_SPERM, ['IUCN status', 'Vulnerable'], ['Statut UICN', 'Vulnérable']),
    fact(NOAA_SPERM, ['US status', 'Endangered under the Endangered Species Act'], ['Statut aux États-Unis', 'En danger selon la loi américaine sur les espèces menacées']),
  ],
}

const NOAA_ORCA: Source = { label: 'NOAA Fisheries', url: 'https://www.fisheries.noaa.gov/species/killer-whale' }
const NAMMCO_ORCA: Source = { label: 'NAMMCO', url: 'https://nammco.no/killer-whale/' }
const TOWERS: Source = {
  label: 'Towers et al., ICES Journal of Marine Science, 2019',
  url: 'https://repository.library.noaa.gov/view/noaa/62978',
}

export const ORCA: Species = {
  id: 'orca',
  commonName: { en: 'Orca (killer whale)', fr: 'Orque (épaulard)' },
  scientificName: 'Orcinus orca',
  facts: [
    fact(NAMMCO_ORCA, ['Average length', 'Males 6–8 m; females 5–7 m'], ['Longueur moyenne', '6 à 8\u00a0m pour les mâles\u00a0; 5 à 7\u00a0m pour les femelles']),
    fact(NAMMCO_ORCA, ['Average weight', 'Males 5–6 tonnes; females 3–4 tonnes'], ['Masse moyenne', '5 à 6\u00a0tonnes pour les mâles\u00a0; 3 à 4\u00a0tonnes pour les femelles']),
    fact(NOAA_ORCA, ['Habitat', 'Found in every ocean'], ['Habitat', 'Présente dans tous les océans']),
    fact(NAMMCO_ORCA, ['Diet', 'Varied: fish, sharks, seals, other cetaceans, seabirds, reptiles and squid'], ['Alimentation', 'Variée\u00a0: poissons, requins, phoques, autres cétacés, oiseaux marins, reptiles et calmars']),
    fact(NOAA_ORCA, ['Culture', 'Diet is shaped mainly by the learned hunting tactics of each ecotype'], ['Culture', 'Le régime dépend surtout des techniques de chasse apprises au sein de chaque écotype']),
    fact(NAMMCO_ORCA, ['Social life', 'The main stable unit is a matriline led by the oldest female'], ['Vie sociale', 'L’unité stable de base est une lignée maternelle menée par la femelle la plus âgée']),
    fact(NAMMCO_ORCA, ['Usual depth', 'Mostly in the top 20 m; foraging dives to 100–250 m'], ['Profondeur habituelle', 'Surtout dans les 20 premiers mètres\u00a0; plongées de chasse de 100 à 250\u00a0m']),
    fact(TOWERS, ['Deep dive', '1,087 m, by a tagged orca taking fish from longlines off South Georgia'], ['Plongée profonde', '1\u202f087\u00a0m, pour une orque balisée qui prélevait des poissons sur des palangres au large de la Géorgie du Sud']),
    fact(NOAA_ORCA, ['Lifespan', 'Females typically about 50 years (up to at least 90); males about 30 (at least 60)'], ['Longévité', 'Environ 50\u00a0ans en général pour les femelles (au moins 90 au maximum)\u00a0; 30\u00a0ans pour les mâles (au moins 60)']),
    fact(NAMMCO_ORCA, ['IUCN status (Europe)', 'Least Concern (2023 regional assessment)'], ['Statut UICN (Europe)', 'Préoccupation mineure (évaluation régionale de 2023)']),
    fact(NOAA_ORCA, ['US status', 'The Southern Resident population is listed as endangered'], ['Statut aux États-Unis', 'La population des résidentes du Sud est classée en danger']),
  ],
}
