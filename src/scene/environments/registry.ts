import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export interface Environment {
  id: string
  name: string
  /** Lazily loaded so that only the zone being visited is downloaded. Absent until built. */
  Scene?: LazyExoticComponent<ComponentType>
}

export const ENVIRONMENTS: Environment[] = [
  { id: 'surface', name: 'The Surface' },
  { id: 'blue', name: 'The Blue', Scene: lazy(() => import('./TheBlue')) },
  { id: 'giants', name: 'The Giants' },
  { id: 'abyss', name: 'The Abyss' },
  { id: 'orcas', name: 'Orca World' },
]

export const ACTIVE_ENVIRONMENT = ENVIRONMENTS[1]
