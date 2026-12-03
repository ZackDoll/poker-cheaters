import { useEffect, useRef, useState } from 'react'
import { formatChips } from '../helpers/cards.js'

// Counts from the previous value to the new one. Respects reduced-motion by jumping.
function AnimatedNumber({ value, format = formatChips, duration = 600 }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  const frame = useRef(0)

  useEffect(() => {
    const start = from.current
    if (start === value) return undefined
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const began = performance.now()
    function tick(now) {
      const t = reduce ? 1 : Math.min(1, Math.max(0, (now - began) / duration))
      const eased = 1 - (1 - t) ** 3
      const next = start + (value - start) * eased
      from.current = next
      setShown(next)
      if (t < 1) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [value, duration])

  return <span>{format(Math.round(shown))}</span>
}

export default AnimatedNumber
