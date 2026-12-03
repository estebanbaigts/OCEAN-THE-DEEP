import { useGLTF } from '@react-three/drei'
import { Blow } from '../life/Blow'
import { Bubbles } from '../life/Bubbles'
import { FishSchools } from '../life/FishSchools'
import { Jellyfish } from '../life/Jellyfish'
import { FeedingKrill, Krill } from '../life/Krill'
import { MarineSnow } from '../life/MarineSnow'
import { Splashes } from '../physics/Splashes'
import { BLUE_MODEL } from '../whale/anatomy'
import { lodUrls, WhalePod } from '../whale/WhalePod'
import { ZONES } from './zones'

// Fetched as soon as this zone's code arrives, and never for another zone.
useGLTF.preload(lodUrls(BLUE_MODEL))

/** Zone 2, "The Blue": open water, a pod of blue whales and the life around them. */
export default function TheBlue() {
  return (
    <>
      <WhalePod zone={ZONES.blue} />
      <FishSchools />
      <Krill />
      <FeedingKrill />
      <Jellyfish />
      <MarineSnow />
      <Bubbles zone={ZONES.blue} />
      <Blow zone={ZONES.blue} />
      <Splashes zone={ZONES.blue} />
    </>
  )
}
