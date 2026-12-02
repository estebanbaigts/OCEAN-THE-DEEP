import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { Localised } from '../../i18n/languages'

export interface Environment {
  id: string
  name: Localised
  /** Lazily loaded so that only the zone being visited is downloaded. Absent until built. */
  Scene?: LazyExoticComponent<ComponentType>
}

export const ENVIRONMENTS: Environment[] = [
  { id: 'surface', name: { en: 'The Surface', fr: 'La Surface' } },
  { id: 'blue', name: { en: 'The Blue', fr: 'Le Grand Bleu' }, Scene: lazy(() => import('./TheBlue')) },
  { id: 'giants', name: { en: 'The Giants', fr: 'Les Géants' } },
  { id: 'abyss', name: { en: 'The Abyss', fr: 'Les Abysses' } },
  { id: 'orcas', name: { en: 'Orca World', fr: 'Les Orques' } },
]

export const ACTIVE_ENVIRONMENT = ENVIRONMENTS[1]
