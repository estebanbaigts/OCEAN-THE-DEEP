import { useGLTF } from '@react-three/drei'
import { GlowJellies } from '../life/GlowJellies'
import { Lanternfish } from '../life/Lanternfish'
import { MarineSnow } from '../life/MarineSnow'
import { Plankton } from '../life/Plankton'
import { Siphonophores } from '../life/Siphonophores'
import { SPERM_MODEL } from '../whale/anatomy'
import { lodUrls, WhalePod } from '../whale/WhalePod'
import { ZONES } from './zones'

// Fetched as soon as this zone's code arrives, and never for another zone.
useGLTF.preload(lodUrls(SPERM_MODEL))

/** Zone 4, "The Abyss": a dive into the dark, where a sperm whale is met and all other light is made by the living. */
export default function TheAbyss() {
  return (
    <>
      <WhalePod zone={ZONES.abyss} />
      <MarineSnow glow={0.16} lamp />
      <Plankton />
      <GlowJellies />
      <Siphonophores />
      <Lanternfish />
    </>
  )
}
