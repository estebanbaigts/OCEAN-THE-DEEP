import { useEffect, useState } from 'react'
import { useExperience } from '../core/store'
import { world } from '../core/world'
import { useStrings } from '../i18n/ui'
import { CYCLE } from '../scene/whale/orcas'
import { AUTHOR } from './author'
import { Signature } from './Signature'

// A modal dialog keeps the focus, answers Escape from anywhere and puts the controls behind it out of reach.
const open = (node: HTMLDialogElement | null) => {
  if (!node || node.open) return
  node.showModal()
  // React honours autoFocus on form controls only, not on a link.
  node.querySelector<HTMLElement>('.button')?.focus({ preventScroll: true })
}

/** The last page of the film: once per visit, when Orca World, the final zone, has played through. */
export function Outro() {
  // Stays mounted while the interface is hidden, so that a page once closed stays closed.
  const watching = useExperience((s) => s.phase === 'experience' && s.zone === 'orcas' && !s.pendingZone && !s.uiHidden)
  const [state, setState] = useState<'waiting' | 'open' | 'closed'>('waiting')
  const t = useStrings()

  useEffect(() => {
    if (!watching || state !== 'waiting') return
    // Film time, which stands still while the tab is hidden. A zone not yet drawn, or that failed to load, has no arrival (-Infinity).
    const timer = window.setInterval(() => Number.isFinite(world.arrivedAt) && world.time - world.arrivedAt >= CYCLE && setState('open'), 1000)
    return () => window.clearInterval(timer)
  }, [watching, state])

  if (!watching || state !== 'open') return null
  const close = () => setState('closed')
  return (
    <dialog className="outro" aria-labelledby="outro-title" ref={open} onClose={close}>
      <Signature />
      <h2 id="outro-title">{t.outroQuestion}</h2>
      <a className="button" href={AUTHOR.url} target="_blank" rel="noreferrer">
        {t.contact}
      </a>
      <button className="link" onClick={close}>
        {t.keepWatching}
      </button>
    </dialog>
  )
}
