import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { Localised } from '../../i18n/languages'
import type { ZoneId } from './zones'

export interface Environment {
  id: ZoneId | 'surface'
  name: Localised
  /** Lazily loaded so that only the zone being visited is downloaded. Absent until built. */
  Scene?: LazyExoticComponent<ComponentType>
}

export const ENVIRONMENTS: Environment[] = [
  { id: 'surface', name: { en: 'The Surface', fr: 'La Surface' } },
  { id: 'blue', name: { en: 'The Blue', fr: 'Le Grand Bleu' }, Scene: lazy(() => import('./TheBlue')) },
  { id: 'giants', name: { en: 'The Giants', fr: 'Les Géants' }, Scene: lazy(() => import('./TheGiants')) },
  { id: 'abyss', name: { en: 'The Abyss', fr: 'Les Abysses' }, Scene: lazy(() => import('./TheAbyss')) },
  { id: 'orcas', name: { en: 'Orca World', fr: 'Les Orques' }, Scene: lazy(() => import('./TheOrcas')) },
]

/** Whether the navigation leads there: a zone with a scene, or the surface, seen from above The Blue. */
export const isOpen = (e: Environment) => !!e.Scene || e.id === 'surface'

export const environment = (id: Environment['id']) => ENVIRONMENTS.find((e) => e.id === id)!
