import { useEffect, useState } from 'react'
import { useExperience } from '../core/store'
import { useStrings } from '../i18n/ui'

/** Says once how to call the controls back; repeating it would be one more thing on the film. */
export function TapHint() {
  // An interface hidden on purpose does not come back with a tap on the water.
  const showing = useExperience((s) => s.uiIdle && !s.uiHidden)
  const [told, setTold] = useState(false)
  const t = useStrings()
  // Once seen and dismissed, even before it has faded, it has been told.
  useEffect(() => {
    if (showing) return () => setTold(true)
  }, [showing])
  if (!showing || told) return null
  return (
    <p className="tap-hint" onAnimationEnd={() => setTold(true)}>
      {t.tapForControls}
    </p>
  )
}
