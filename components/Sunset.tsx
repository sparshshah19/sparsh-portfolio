'use client'
import { useEffect, useRef } from 'react'

// An original, procedurally drawn sunset over open water: a glowing sun on
// the horizon, streaky lit clouds, distant islands, a drifting sailboat,
// a shimmering sun path on the water and slow rolling wave glints.
// Generated from fixed seeds so server and client render identically.

const W = 1600
const H = 900
const HORIZON = 540
const SUN_X = 1120

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Low, soft island silhouette sitting on the horizon between x0 and x1.
function island(seed: number, x0: number, x1: number, peak: number) {
  const r = rng(seed)
  const n = 40
  let d = `M${x0},${HORIZON + 1}`
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = x0 + (x1 - x0) * t
    const hump = Math.pow(Math.sin(Math.PI * t), 0.7)
    const y = HORIZON - peak * hump * (0.85 + r() * 0.3)
    d += ` L${x.toFixed(1)},${y.toFixed(1)}`
  }
  return d + ` L${x1},${HORIZON + 1} Z`
}

const ISLANDS = [
  { d: island(5, -160, 560, 70), fill: 'var(--island-a)', depth: 6 },
  { d: island(9, 120, 420, 34), fill: 'var(--island-b)', depth: 4 },
  { d: island(13, 1330, 1560, 26), fill: 'var(--island-b)', depth: 4 },
]

const STARS = (() => {
  const r = rng(7)
  return Array.from({ length: 45 }, () => ({
    x: r() * W, y: r() * 220, r: 0.5 + r() * 1.1, delay: r() * 6, dur: 3 + r() * 4,
  }))
})()

// Sun path: streaks that widen and spread out as they come toward the viewer.
const GLINTS = (() => {
  const r = rng(21)
  const out: { y: number; w: number; h: number; o: number; dx: number; delay: number; dur: number }[] = []
  let y = HORIZON + 6
  for (let i = 0; y < H + 20; i++) {
    const depth = (y - HORIZON) / (H - HORIZON)
    out.push({
      y,
      w: 70 + depth * 260 * (0.5 + r() * 0.7),
      h: 2 + depth * 5,
      o: 0.75 - depth * 0.5,
      dx: (r() - 0.5) * (30 + depth * 180),
      delay: -r() * 4,
      dur: 2.5 + r() * 2.5,
    })
    y += 9 + depth * 34
  }
  return out
})()

// Scattered wave glints across the rest of the water.
const WAVES = (() => {
  const r = rng(33)
  return Array.from({ length: 70 }, () => {
    const depth = r()
    const y = HORIZON + 12 + depth * depth * (H - HORIZON)
    return { x: r() * W, y, len: 14 + depth * 70, sw: 0.8 + depth * 1.8, delay: -r() * 10, dur: 6 + r() * 6 }
  })
})()

const CLOUDS = [
  { y: 330, s: 1.6, dur: 240, delay: -60, o: 0.55 },
  { y: 400, s: 1.1, dur: 200, delay: -150, o: 0.5 },
  { y: 250, s: 1.3, dur: 280, delay: -20, o: 0.4 },
  { y: 450, s: 0.9, dur: 180, delay: -100, o: 0.45 },
  { y: 160, s: 1.0, dur: 220, delay: -190, o: 0.3 },
]

export default function Sunset() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    let tx = 0, ty = 0, cx = 0, cy = 0
    const onMove = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth - 0.5
      ty = e.clientY / window.innerHeight - 0.5
    }
    const tick = () => {
      cx += (tx - cx) * 0.05
      cy += (ty - cy) * 0.05
      el.style.setProperty('--mx', cx.toFixed(4))
      el.style.setProperty('--my', cy.toFixed(4))
      raf = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(tick)
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [])

  const shift = (depth: number) => ({
    transform: `translate(calc(var(--mx) * ${-depth}px), calc(var(--my) * ${-depth * 0.4}px))`,
  })

  return (
    <div ref={root} aria-hidden="true" className="ss-root">
      <style>{`
        .ss-root { position: fixed; inset: 0; z-index: -1; overflow: hidden; --mx: 0; --my: 0; background: var(--root-bg); transition: background 1.2s ease; }
        .ss-root stop { transition: stop-color 1.2s ease; }
        .ss-root path, .ss-root ellipse, .ss-root rect, .ss-root line { transition: fill 1.2s ease, stroke 1.2s ease; }
        .ss-stars { opacity: var(--star-o); transition: opacity 1.2s ease; }
        .ss-sunwrap { transform: translate(var(--sun-x), var(--sun-y)); transition: transform 1.6s cubic-bezier(.22,1,.36,1); }
        .ss-root svg { width: 100%; height: 100%; display: block; overflow: visible; }
        .ss-scrim { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 55% 75% at 50% 45%, var(--scrim-0), var(--scrim-1) 70%, transparent 100%); transition: background 1.2s ease; }
        .ss-star { animation: ss-twinkle var(--d) ease-in-out var(--dl) infinite; }
        .ss-cloud { animation: ss-drift var(--d) linear var(--dl) infinite; }
        .ss-glint { transform-box: fill-box; transform-origin: center; animation: ss-shimmer var(--d) ease-in-out var(--dl) infinite alternate; }
        .ss-wave { animation: ss-wave var(--d) ease-in-out var(--dl) infinite; }
        .ss-boat { animation: ss-sail 140s ease-in-out infinite alternate; }
        .ss-bob { transform-box: fill-box; transform-origin: bottom center; animation: ss-bob 5s ease-in-out infinite alternate; }
        .ss-flock { animation: ss-fly 60s linear -18s infinite; }
        .ss-wing { transform-box: fill-box; transform-origin: center; animation: ss-flap .9s ease-in-out infinite alternate; }
        .ss-sun { animation: ss-glow 8s ease-in-out infinite alternate; }
        @keyframes ss-twinkle { 0%,100% { opacity: .1 } 50% { opacity: .6 } }
        @keyframes ss-drift { from { transform: translateX(-700px) } to { transform: translateX(${W + 700}px) } }
        @keyframes ss-shimmer { from { transform: scaleX(.6); opacity: .35 } to { transform: scaleX(1.1); opacity: .85 } }
        @keyframes ss-wave { 0% { transform: translateX(-14px); opacity: 0 } 50% { opacity: .55 } 100% { transform: translateX(14px); opacity: 0 } }
        @keyframes ss-sail { from { transform: translateX(-160px) } to { transform: translateX(60px) } }
        @keyframes ss-bob { from { transform: rotate(-1.5deg) translateY(0) } to { transform: rotate(1.5deg) translateY(1.5px) } }
        @keyframes ss-fly { from { transform: translate(-200px, 30px) } to { transform: translate(${W + 200}px, -50px) } }
        @keyframes ss-flap { from { transform: scaleY(1) } to { transform: scaleY(-0.4) } }
        @keyframes ss-glow { from { opacity: .8 } to { opacity: 1 } }
        @media (prefers-reduced-motion: reduce) {
          .ss-star, .ss-cloud, .ss-glint, .ss-wave, .ss-boat, .ss-bob, .ss-flock, .ss-wing, .ss-sun { animation: none; }
        }
      `}</style>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ss-sky" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2={HORIZON}>
            <stop offset="0" style={{ stopColor: 'var(--sky-0)' }} />
            <stop offset="0.3" style={{ stopColor: 'var(--sky-1)' }} />
            <stop offset="0.55" style={{ stopColor: 'var(--sky-2)' }} />
            <stop offset="0.74" style={{ stopColor: 'var(--sky-3)' }} />
            <stop offset="0.88" style={{ stopColor: 'var(--sky-4)' }} />
            <stop offset="1" style={{ stopColor: 'var(--sky-5)' }} />
          </linearGradient>
          <linearGradient id="ss-water" gradientUnits="userSpaceOnUse" x1="0" y1={HORIZON} x2="0" y2={H + 100}>
            <stop offset="0" style={{ stopColor: 'var(--sea-0)' }} />
            <stop offset="0.12" style={{ stopColor: 'var(--sea-1)' }} />
            <stop offset="0.4" style={{ stopColor: 'var(--sea-2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--sea-3)' }} />
          </linearGradient>
          <radialGradient id="ss-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" style={{ stopColor: 'var(--halo-0)' }} stopOpacity="0.9" />
            <stop offset="0.35" style={{ stopColor: 'var(--halo-1)' }} stopOpacity="0.45" />
            <stop offset="1" style={{ stopColor: 'var(--halo-2)' }} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ss-sunfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--sun-0)' }} />
            <stop offset="1" style={{ stopColor: 'var(--sun-1)' }} />
          </linearGradient>
          <clipPath id="ss-above">
            <rect x={-400} y={-400} width={W + 800} height={HORIZON + 400} />
          </clipPath>
          <filter id="ss-soft" x="-50%" y="-200%" width="200%" height="500%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="ss-glintblur" x="-20%" y="-200%" width="140%" height="500%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
          <filter id="ss-haze" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>

        {/* sky */}
        <rect x={-400} y={-400} width={W + 800} height={HORIZON + 400} fill="url(#ss-sky)" />
        <g className="ss-stars">
          {STARS.map((s, i) => (
            <circle
              key={i} className="ss-star" cx={s.x} cy={s.y} r={s.r} fill="#fff"
              style={{ ['--d' as string]: `${s.dur}s`, ['--dl' as string]: `${s.delay}s` }}
            />
          ))}
        </g>

        {/* sun, half set */}
        <g clipPath="url(#ss-above)">
          <g className="ss-sunwrap">
            <ellipse className="ss-sun" cx={SUN_X} cy={HORIZON} rx={620} ry={300} fill="url(#ss-halo)" />
            <circle cx={SUN_X} cy={HORIZON + 18} r={74} fill="url(#ss-sunfill)" />
          </g>
        </g>

        {/* streaky lit clouds */}
        {CLOUDS.map((c, i) => (
          <g
            key={i} className="ss-cloud" opacity={c.o}
            style={{ ['--d' as string]: `${c.dur}s`, ['--dl' as string]: `${c.delay}s` }}
          >
            <g transform={`translate(0 ${c.y}) scale(${c.s} 1)`} filter="url(#ss-soft)">
              <ellipse cx={0} cy={0} rx={240} ry={11} style={{ fill: 'var(--cloud-a)' }} />
              <ellipse cx={90} cy={-9} rx={150} ry={9} style={{ fill: 'var(--cloud-b)' }} />
              <ellipse cx={-120} cy={6} rx={130} ry={7} style={{ fill: 'var(--cloud-c)' }} />
              <ellipse cx={30} cy={-16} rx={110} ry={7} style={{ fill: 'var(--cloud-d)' }} />
            </g>
          </g>
        ))}

        {/* birds */}
        <g className="ss-flock">
          {[[0, 0, 1], [26, 14, 0.8], [-22, 18, 0.85], [48, 30, 0.65], [-40, 34, 0.7]].map(([x, y, s], i) => (
            <g key={i} transform={`translate(${x} ${230 + y}) scale(${s})`}>
              <path
                className="ss-wing" d="M-9,0 Q-4.5,-5 0,0 Q4.5,-5 9,0" fill="none"
                strokeWidth={1.6} strokeLinecap="round" style={{ stroke: 'var(--bird)', animationDelay: `${i * 0.13}s` }}
              />
            </g>
          ))}
        </g>

        {/* distant islands */}
        {ISLANDS.map((l, i) => (
          <g key={i} style={shift(l.depth)}>
            <path d={l.d} style={{ fill: l.fill }} />
          </g>
        ))}

        {/* water */}
        <rect x={-400} y={HORIZON} width={W + 800} height={H - HORIZON + 400} fill="url(#ss-water)" />
        <rect x={-400} y={HORIZON - 2} width={W + 800} height={5} style={{ fill: 'var(--haze)' }} opacity={0.55} filter="url(#ss-haze)" />

        {/* island reflections */}
        {ISLANDS.map((l, i) => (
          <g key={i} style={shift(l.depth)} opacity={0.22}>
            <path d={l.d} style={{ fill: l.fill }} transform={`translate(0 ${HORIZON * 2}) scale(1 -1)`} filter="url(#ss-haze)" />
          </g>
        ))}

        {/* sun path */}
        <g style={shift(2)} filter="url(#ss-glintblur)">
          {GLINTS.map((g, i) => (
            <rect
              key={i} className="ss-glint" x={SUN_X + g.dx - g.w / 2} y={g.y} width={g.w} height={g.h} rx={g.h / 2}
              opacity={g.o}
              style={{ fill: 'var(--glint)', ['--d' as string]: `${g.dur}s`, ['--dl' as string]: `${g.delay}s` }}
            />
          ))}
        </g>

        {/* wave glints */}
        <g>
          {WAVES.map((w, i) => (
            <line
              key={i} className="ss-wave" x1={w.x} y1={w.y} x2={w.x + w.len} y2={w.y}
              strokeWidth={w.sw} strokeLinecap="round"
              style={{ stroke: 'var(--wave)', ['--d' as string]: `${w.dur}s`, ['--dl' as string]: `${w.delay}s` }}
            />
          ))}
        </g>

        {/* sailboat */}
        <g style={shift(8)}>
          <g className="ss-boat">
            <g transform={`translate(380 ${HORIZON + 26})`}>
              <g className="ss-bob">
                <path d="M-22,0 L22,0 L15,7 L-15,7 Z" style={{ fill: 'var(--boat-0)' }} />
                <path d="M0,-2 L0,-46 L20,-4 Z" style={{ fill: 'var(--boat-1)' }} />
                <path d="M-2,-4 L-2,-38 L-16,-4 Z" style={{ fill: 'var(--boat-2)' }} />
              </g>
              <g opacity={0.25} transform="translate(0 14) scale(1 -0.6)" filter="url(#ss-haze)">
                <path d="M0,-2 L0,-46 L20,-4 Z" style={{ fill: 'var(--boat-0)' }} />
                <path d="M-2,-4 L-2,-38 L-16,-4 Z" style={{ fill: 'var(--boat-0)' }} />
              </g>
            </g>
          </g>
        </g>
      </svg>
      <div className="ss-scrim" />
    </div>
  )
}
