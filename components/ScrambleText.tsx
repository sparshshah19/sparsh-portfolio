'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

// Letters flicker through glyphs in sunset colours, then settle one by one.
// Plays on load and again on hover. Moving off plays a different animation:
// a wave where each letter hops and flashes. Server render shows the final text.

const GLYPHS = '!<>/[]{}=+*^?#%&~∞■◆●▲§¶ΣΔΩ01'
const COLORS = ['#ffd79c', '#f6a3b0', '#c3b1ff', '#ff9e7a', '#9cc8ff']
const FONTS = [
  "ui-monospace, 'SF Mono', Menlo, monospace",
  "'Instrument Serif', Georgia, serif",
  "Satoshi, system-ui, sans-serif",
]

type Cell = { ch: string; color?: string; font?: string }

export default function ScrambleText({ text, style }: { text: string; style?: React.CSSProperties }) {
  const [cells, setCells] = useState<Cell[]>(() => [...text].map(ch => ({ ch })))
  const running = useRef(false)
  const timer = useRef<ReturnType<typeof setInterval>>()
  const [waving, setWaving] = useState(0)
  const waveTimer = useRef<ReturnType<typeof setTimeout>>()

  const play = useCallback(() => {
    if (running.current) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    running.current = true
    const chars = [...text]
    const start = performance.now()
    const settleAt = chars.map((_, i) => 300 + i * 85 + Math.random() * 320)
    const pick = <T,>(a: T[] | string) => a[Math.floor(Math.random() * a.length)] as T

    timer.current = setInterval(() => {
      const t = performance.now() - start
      let done = true
      setCells(chars.map((ch, i) => {
        if (ch === ' ' || t >= settleAt[i]) return { ch }
        done = false
        return { ch: pick<string>(GLYPHS), color: pick(COLORS), font: pick(FONTS) }
      }))
      if (done) {
        clearInterval(timer.current)
        running.current = false
      }
    }, 50)
  }, [text])

  const wave = useCallback(() => {
    if (running.current) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    clearTimeout(waveTimer.current)
    setWaving(w => w + 1)
    waveTimer.current = setTimeout(() => setWaving(0), 700 + text.length * 45)
  }, [text])

  useEffect(() => {
    play()
    return () => { clearInterval(timer.current); clearTimeout(waveTimer.current); running.current = false }
  }, [play])

  return (
    <h1 aria-label={text} onMouseEnter={play} onMouseLeave={wave} className={`scramble${waving ? ' wave' : ''}`} style={{ cursor: 'default', ...style }}>
      {cells.map((c, i) => (
        <span
          key={waving ? `${waving}-${i}` : i}
          className={waving ? 'wave-ch' : undefined}
          aria-hidden="true"
          style={c.color
            ? { color: c.color, WebkitTextFillColor: c.color, fontFamily: c.font, fontStyle: 'normal', fontSize: '0.8em' }
            : waving ? ({ '--i': i } as React.CSSProperties) : undefined}
        >
          {c.ch === ' ' ? ' ' : c.ch}
        </span>
      ))}
    </h1>
  )
}
