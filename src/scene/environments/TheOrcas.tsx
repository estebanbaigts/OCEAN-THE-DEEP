import { useGLTF } from '@react-three/drei'
import { Blow } from '../life/Blow'
import { Bubbles } from '../life/Bubbles'
import { FishSchools } from '../life/FishSchools'
import { MarineSnow } from '../life/MarineSnow'
import { Splashes } from '../physics/Splashes'
import { ORCA_MODEL } from '../whale/anatomy'
import { lastBlow } from '../whale/orcas'
import { lodUrls, WhalePod } from '../whale/WhalePod'
import { ZONES } from './zones'

// Fetched as soon as this zone's code arrives, and never for another zone.
useGLTF.preload(lodUrls(ORCA_MODEL))

/** Zone 5, "Orca World": a pod of five near the surface, porpoising, playing and spy-hopping. */
export default function TheOrcas() {
  return (
    <>
      <WhalePod zone={ZONES.orcas} />
      <FishSchools />
      <MarineSnow />
      <Bubbles zone={ZONES.orcas} />
      {ZONES.orcas.members.map((member, index) => (
        // An orca's breath is a small bush beside the column of a great whale.
        <Blow key={member.id} zone={ZONES.orcas} index={index} size={0.34 * member.scale} latest={lastBlow} />
      ))}
      <Splashes zone={ZONES.orcas} />
    </>
  )
}
