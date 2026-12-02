import { Bubbles } from '../environment/Bubbles'
import { FishSchools } from '../environment/FishSchool'
import { MarineSnow } from '../environment/MarineSnow'
import { BlueWhale } from '../whale/BlueWhale'

/** Zone 2, "The Blue": open water, one blue whale, and a sense of immensity. */
export default function TheBlue() {
  return (
    <>
      <BlueWhale />
      <FishSchools />
      <MarineSnow />
      <Bubbles />
    </>
  )
}
