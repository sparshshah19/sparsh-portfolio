'use client'
import { useEffect, useRef } from 'react'

// A tiny glowing sun replaces the cursor on desktop. It sheds drifting ember
// sparks as it moves, a soft halo trails behind and swells over anything
// clickable, and clicks burst into rays of light. Off for touch devices and
// for anyone who prefers reduced motion.

const COLORS = ['255,226,174', '255,179,161', '246,163,208', '255,158,122', '255,215,156']
const COLORS_DAY = ['245,158,11', '249,115,98', '224,85,155', '234,88,12', '251,191,36']

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string; twinkle: number }
type Ripple = { x: number; y: number; t: number }

export default function SunCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fine = window.matchMedia?.('(pointer: fine)').matches
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const canvas = canvasRef.current, dot = dotRef.current, halo = haloRef.current
    if (!fine || reduced || !canvas || !dot || !halo) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    document.documentElement.classList.add('sun-cursor-on')

    let w = 0, h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const sparks: Spark[] = []
    const ripples: Ripple[] = []
    let mx = -100, my = -100, hx = -100, hy = -100, lx = -100, ly = -100
    let visible = false, hovering = false, pressed = false
    let raf = 0
    let day = false

    const pick = () => { const c = day ? COLORS_DAY : COLORS; return c[Math.floor(Math.random() * c.length)] }
    const spawn = (x: number, y: number, speed: number, n: number, spread = Math.PI * 2, base = 0) => {
      for (let i = 0; i < n; i++) {
        const a = base + (Math.random() - 0.5) * spread
        const v = speed * (0.4 + Math.random() * 0.8)
        const max = 40 + Math.random() * 40
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, r: 0.8 + Math.random() * 1.8, c: pick(), twinkle: Math.random() * 6 })
      }
    }

    const onMove = (e: PointerEvent) => {
      mx = e.clientX; my = e.clientY
      if (!visible) { visible = true; hx = lx = mx; hy = ly = my; dot.style.opacity = '1'; halo.style.opacity = '1' }
      const dist = Math.hypot(mx - lx, my - ly)
      const n = Math.min(4, Math.floor(dist / 9))
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n)
        spawn(lx + (mx - lx) * t, ly + (my - ly) * t, 0.5, 1)
      }
      lx = mx; ly = my
      const target = e.target as Element | null
      hovering = !!target?.closest?.('a, button, [role="button"], h1, .sticker')
    }
    const onDown = (e: PointerEvent) => {
      pressed = true
      ripples.push({ x: e.clientX, y: e.clientY, t: 0 })
      spawn(e.clientX, e.clientY, 3.6, 22)
    }
    const onUp = () => { pressed = false }
    const onLeave = () => { visible = false; dot.style.opacity = '0'; halo.style.opacity = '0' }

    const tick = () => {
      hx += (mx - hx) * 0.16
      hy += (my - hy) * 0.16
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%) scale(${pressed ? 0.6 : hovering ? 0.5 : 1})`
      halo.style.transform = `translate(${hx}px, ${hy}px) translate(-50%, -50%) scale(${pressed ? 0.8 : hovering ? 1.8 : 1})`
      halo.classList.toggle('is-hover', hovering)

      day = document.documentElement.dataset.theme === 'light'
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = day ? 'source-over' : 'lighter'

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]
        r.t += 1
        const p = r.t / 45
        if (p >= 1) { ripples.splice(i, 1); continue }
        const ease = 1 - Math.pow(1 - p, 3)
        ctx.strokeStyle = day ? `rgba(234,88,12,${(1 - p) * 0.6})` : `rgba(255,214,160,${(1 - p) * 0.7})`
        ctx.lineWidth = 2 * (1 - p) + 0.5
        ctx.beginPath(); ctx.arc(r.x, r.y, 6 + ease * 60, 0, Math.PI * 2); ctx.stroke()
        // sunbeam rays
        ctx.lineWidth = 1.5
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 + p * 0.6
          const r0 = 10 + ease * 26, r1 = r0 + 14 * (1 - p)
          ctx.strokeStyle = day ? `rgba(245,158,11,${(1 - p) * 0.8})` : `rgba(255,236,190,${(1 - p) * 0.8})`
          ctx.beginPath()
          ctx.moveTo(r.x + Math.cos(a) * r0, r.y + Math.sin(a) * r0)
          ctx.lineTo(r.x + Math.cos(a) * r1, r.y + Math.sin(a) * r1)
          ctx.stroke()
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.life -= 1
        if (s.life <= 0) { sparks.splice(i, 1); continue }
        s.vx *= 0.96; s.vy = s.vy * 0.96 - 0.025 // embers drift upward
        s.x += s.vx; s.y += s.vy
        s.twinkle += 0.3
        const a = (s.life / s.max) * (0.65 + 0.35 * Math.sin(s.twinkle))
        const r = s.r * (0.5 + s.life / s.max)
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 4)
        g.addColorStop(0, `rgba(${s.c},${a})`)
        g.addColorStop(1, `rgba(${s.c},0)`)
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(s.x, s.y, r * 4, 0, Math.PI * 2); ctx.fill()
      }
      if (sparks.length > 400) sparks.splice(0, sparks.length - 400)

      ctx.globalCompositeOperation = 'source-over'
      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    document.addEventListener('pointerleave', onLeave)
    window.addEventListener('resize', resize)
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('resize', resize)
      document.documentElement.classList.remove('sun-cursor-on')
    }
  }, [])

  return (
    <div aria-hidden="true">
      <canvas ref={canvasRef} className="sc-canvas" />
      <div ref={haloRef} className="sc-halo" />
      <div ref={dotRef} className="sc-dot" />
    </div>
  )
}
