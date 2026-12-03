import { Vector3 } from 'three'
import { BLUE_WHALE, HUMPBACK_WHALE, ORCA, SPERM_WHALE, type Species } from '../../data/species'
import type { Localised } from '../../i18n/languages'
import { ABYSS_SHOT_LINES, GIANTS_SHOT_LINES, ORCA_SHOT_LINES, SHOT_LINES, type LineId } from '../../narrative/script'
import { ABYSS_SHOTS, GIANTS_SHOTS, ORCA_SHOTS, SHOTS, type Shot } from '../camera/shots'
import { BLUE_MODEL, HUMPBACK_MODEL, ORCA_MODEL, SPERM_MODEL, type WhaleModel } from '../whale/anatomy'
import { ABYSS_TOP, diveDepth, diveTime } from '../whale/deep'
import type { WhalePose } from '../whale/motion'
import { orcaLift, orcaPose, ORCAS, requestRun } from '../whale/orcas'
import { humpbackPose, HUMPBACKS, memberPose, POD, SPERM_WHALES, spermPose, type PodMember } from '../whale/pod'

export type ZoneId = 'blue' | 'giants' | 'abyss' | 'orcas'

/** What the interface and the camera need to know of a zone before its scene has been downloaded. */
export interface Zone {
  /** At most five: the size of `world.whales` and of the shader loops. */
  members: PodMember[]
  /** Mesh shared by the members, and the species described. */
  model: WhaleModel
  species: Species
  /** An honest word about what is shown, under the species notes. */
  note?: Localised
  /** What the animals are heard to say: the recorded blue whale calls, the synthetic clicks, or nothing. */
  voice: 'calls' | 'clicks' | null
  /** Distances of the following, watching and surface cameras: 1 suits a 25 m animal. */
  reach: number
  /** Pose of a member, as a pure function of time. */
  pose: (index: number, time: number, surfaceRequest: number | null, out: WhalePose, feedRequest?: number | null) => WhalePose
  /** A point that carries the lens, apart from the animals: shots without a subject are framed on it. */
  drift?: (time: number, out: WhalePose) => WhalePose
  shots: Shot[]
  /** The film follows the clock of the zone, counted from the arrival, so that each shot meets its behaviour. */
  synced?: boolean
  /** A schedule of surfacing of the zone's own, when not that of the great whales. */
  surfacing?: {
    /** 0 at cruising depth, 1 with the member at the surface. */
    lift: (index: number, time: number, requested: number | null) => number
    /** Request to store so that the animals come up. */
    request: (time: number, requested: number | null) => number | null
    /** Distance of the surface camera, in the place of `reach`: a pod needs more room than one animal. */
    lookout: number
  }
  /** One optional line of narration per shot, in shot order. */
  lines: (LineId | null)[]
  /** Heights between which the free camera may swim. */
  freeY: [min: number, max: number]
  /** Depth in metres on arrival, counted down or up to while travelling. */
  depth: number
  /** Colour of the travel veil at this end of the journey. */
  veil: string
}

const UP = new Vector3(0, 1, 0)

/** The point of the dive: it sinks into the dark, then hangs there, the lens turning about it. */
function dive(time: number, out: WhalePose) {
  out.position.set(Math.sin(time / 23) * 1.2, -diveDepth(diveTime(time)) + Math.sin(time * 0.11) * 0.4, Math.cos(time / 31) * 1.2)
  out.heading.setFromAxisAngle(UP, time / 75)
  out.quaternion.copy(out.heading)
  return out
}

export { ABYSS_FLOOR, ABYSS_TOP, DIVE_SECONDS, diveDepth } from '../whale/deep'

export const ZONES: Record<ZoneId, Zone> = {
  blue: { members: POD, model: BLUE_MODEL, species: BLUE_WHALE, voice: 'calls', reach: 1, pose: memberPose, shots: SHOTS, lines: SHOT_LINES, freeY: [-70, -1.2], depth: 25, veil: '#043049' },
  giants: {
    members: HUMPBACKS, model: HUMPBACK_MODEL, species: HUMPBACK_WHALE, voice: null, reach: 0.56,
    note: {
      en: 'The 3D model is a juvenile female. Every whale here is that same model, at slightly different sizes. The figures describe the species.',
      fr: 'Le modèle 3D représente une femelle juvénile. Toutes les baleines présentes ici sont ce même modèle, à des tailles légèrement différentes. Les chiffres décrivent l’espèce.',
    },
    pose: humpbackPose, shots: GIANTS_SHOTS, lines: GIANTS_SHOT_LINES, freeY: [-60, -1.2], depth: 14, veil: '#043049',
  },
  abyss: {
    members: SPERM_WHALES, model: SPERM_MODEL, species: SPERM_WHALE, voice: 'clicks', reach: 0.62,
    note: {
      en: 'The 3D model is an artist’s sperm whale, shown here at 15 m. Its length, route, dive speed and the light on it are staged: almost no daylight reaches these depths. The clicks are synthetic.',
      fr: 'Le modèle 3D est un cachalot créé par un artiste, montré ici à 15\u00a0m. Sa longueur, son trajet, sa vitesse de plongée et la lumière qui l’éclaire relèvent de la mise en scène\u00a0: la lumière du jour n’atteint presque plus ces profondeurs. Les clics sont synthétiques.',
    },
    pose: spermPose, drift: dive, shots: ABYSS_SHOTS, lines: ABYSS_SHOT_LINES, freeY: [-760, -170], depth: ABYSS_TOP, veil: '#000511',
  },
  orcas: {
    members: ORCAS, model: ORCA_MODEL, species: ORCA, voice: null, reach: 0.42,
    note: {
      en: 'All five orcas are the same artist’s model, at different sizes, and its pink tints have been repainted. Their family roles, formations, play, breathing and spy-hop are staged. No orca recording is used.',
      fr: 'Les cinq orques sont le même modèle d’artiste, à des tailles différentes, dont les teintes roses ont été repeintes. Leurs rôles familiaux, formations, jeux, respirations et sorties de tête relèvent de la mise en scène. Aucun enregistrement d’orque n’est utilisé.',
    },
    pose: orcaPose, shots: ORCA_SHOTS, lines: ORCA_SHOT_LINES, synced: true, surfacing: { lift: orcaLift, request: requestRun, lookout: 0.8 },
    freeY: [-50, -1.2], depth: 8, veil: '#043049',
  },
}

export const hasSurfacer = (zone: ZoneId) => ZONES[zone].members.some((m) => m.surfaces)
