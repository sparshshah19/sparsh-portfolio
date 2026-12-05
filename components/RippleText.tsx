'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

// Page title. The letters ripple: each one hops, tilts and flashes a sunset
// colour in turn. Plays on load, on hover and when the mouse moves off.

export default function RippleText({ text, style }: { text: string; style?: React.CSSProperties }) {
  const [run, setRun] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const ripple = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    clearTimeout(timer.current)
    setRun(r => r + 1)
    timer.current = setTimeout(() => setRun(0), 700 + text.length * 45)
  }, [text])

  useEffect(() => {
    ripple()
    return () => clearTimeout(timer.current)
  }, [ripple])

  return (
    <h1
      aria-label={text}
      onMouseEnter={ripple}
      onMouseLeave={ripple}
      className={`ripple-title${run ? ' wave' : ''}`}
      style={{ cursor: 'default', ...style }}
    >
      {[...text].map((ch, i) => (
        <span
          key={run ? `${run}-${i}` : i}
          aria-hidden="true"
          className={run ? 'wave-ch' : undefined}
          style={run ? ({ '--i': i } as React.CSSProperties) : undefined}
        >
          {ch}
        </span>
      ))}
    </h1>
  )
}
