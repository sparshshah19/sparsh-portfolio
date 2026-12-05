'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

const TABS = [
  { label: 'Home', href: '/' },
  { label: 'Experience', href: '/experience' },
  { label: 'Writing', href: '/writing' },
  { label: 'Play', href: '/play' },
]

const ICONS = [
  {
    label: 'Email',
    href: 'mailto:sparsh.shah@uwaterloo.ca',
    svg: (
      <>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </>
    ),
  },
  {
    label: 'GitHub',
    href: 'https://github.com/sparshshah19',
    svg: (
      <>
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        <path d="M9 18c-4.51 2-5-2-7-2" />
      </>
    ),
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/sparshshahh/',
    svg: (
      <>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </>
    ),
  },
  {
    label: 'X',
    href: 'https://x.com/sparshshahh',
    svg: (
      <>
        <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
        <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
      </>
    ),
  },
  {
    label: 'Strava',
    href: 'https://www.strava.com/athletes/1475564199',
    svg: (
      // Strava's chevron mark, filled so it matches the weight of the outline icons
      <path
        d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"
        fill="currentColor"
        stroke="none"
        transform="translate(0.6 0.6) scale(0.95)"
      />
    ),
  },
]

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function activeHref(path: string | null) {
  if (!path || path === '/') return '/'
  if (path.startsWith('/experience')) return '/experience'
  if (path.startsWith('/writing') || path.startsWith('/blog')) return '/writing'
  if (path.startsWith('/play')) return '/play'
  return ''
}

function Tabs() {
  const active = activeHref(usePathname())
  const wrap = useRef<HTMLDivElement>(null)
  const refs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null)
  const [ready, setReady] = useState(false)

  const moveTo = useCallback((href: string) => {
    const el = refs.current[href]
    if (!el) return setPill(null)
    setPill({ x: el.offsetLeft, w: el.offsetWidth })
  }, [])

  useIsoLayoutEffect(() => {
    moveTo(active)
    setReady(true)
    const onResize = () => moveTo(active)
    window.addEventListener('resize', onResize)
    document.fonts?.ready.then(onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [active, moveTo])

  return (
    <div ref={wrap} className={`tabs${ready ? ' ready' : ''}`} onMouseLeave={() => moveTo(active)}>
      <span
        className={`tab-pill${pill ? ' show' : ''}`}
        style={pill ? { width: pill.w, transform: `translateX(${pill.x}px)` } : undefined}
        aria-hidden="true"
      />
      {TABS.map(t => (
        <a
          key={t.href}
          href={t.href}
          ref={el => { refs.current[t.href] = el }}
          className={`tab${t.href === active ? ' is-active' : ''}`}
          aria-current={t.href === active ? 'page' : undefined}
          onMouseEnter={() => moveTo(t.href)}
          onFocus={() => moveTo(t.href)}
        >
          {t.label}
        </a>
      ))}
    </div>
  )
}

function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [spin, setSpin] = useState(0)

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
  }, [])

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('theme', next) } catch {}
    setTheme(next)
    setSpin(s => s + 1)
  }

  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={label} title={label}>
      <svg key={spin} className={spin ? 'theme-icon-enter' : undefined} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {theme === 'dark' ? (
          <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" fill="currentColor" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </>
        )}
      </svg>
    </button>
  )
}

export default function Nav() {
  return (
    <nav className="nav" aria-label="Main">
      <Tabs />
      <div className="nav-right">
        <div className="icons">
          {ICONS.map(i => (
            <a
              key={i.label}
              href={i.href}
              aria-label={i.label}
              title={i.label}
              className="nav-icon"
              target={i.href.startsWith('mailto') ? undefined : '_blank'}
              rel="noreferrer"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {i.svg}
              </svg>
            </a>
          ))}
        </div>
        <span className="nav-sep" aria-hidden="true" />
        <ThemeToggle />
      </div>
    </nav>
  )
}
