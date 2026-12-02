import { Blow } from '../life/Blow'
import { Bubbles } from '../life/Bubbles'
import { FishSchools } from '../life/FishSchools'
import { Jellyfish } from '../life/Jellyfish'
import { Krill } from '../life/Krill'
import { MarineSnow } from '../life/MarineSnow'
import { Splashes } from '../physics/Splashes'
import { WhalePod } from '../whale/WhalePod'

/** Zone 2, "The Blue": open water, a pod of blue whales and the life around them. */
export default function TheBlue() {
  return (
    <>
      <WhalePod />
      <FishSchools />
      <Krill />
      <Jellyfish />
      <MarineSnow />
      <Bubbles />
      <Blow />
      <Splashes />
    </>
  )
}
