import { useGLTF } from '@react-three/drei'
import { Blow } from '../life/Blow'
import { Bubbles } from '../life/Bubbles'
import { FishSchools } from '../life/FishSchools'
import { MarineSnow } from '../life/MarineSnow'
import { Splashes } from '../physics/Splashes'
import { HUMPBACK_MODEL } from '../whale/anatomy'
import { lodUrls, WhalePod } from '../whale/WhalePod'
import { ZONES } from './zones'

// Fetched as soon as this zone's code arrives, and never for another zone.
useGLTF.preload(lodUrls(HUMPBACK_MODEL))

/** Zone 3, "The Giants": humpback whales close to the lens, one of them rolling slowly. */
export default function TheGiants() {
  return (
    <>
      <WhalePod zone={ZONES.giants} />
      <FishSchools />
      <MarineSnow />
      <Bubbles zone={ZONES.giants} />
      <Blow zone={ZONES.giants} />
      <Splashes zone={ZONES.giants} />
    </>
  )
}
