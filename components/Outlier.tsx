'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { answerHash, lookupKeys, parseAnswerFile, TIER_CODES } from '@/lib/outlier/shared'

type Tier = 'common' | 'uncommon' | 'rare' | 'legendary'
type Prompt = { id: string; text: string }
type AnswerMap = ReturnType<typeof parseAnswerFile>
type Found = { key: string; label: string; tier: Tier; points: number }
type Row = { name: string; score: number }
type Boards = { enabled: boolean; today: Row[]; allTime: Row[] }
type Phase = 'intro' | 'countdown' | 'playing' | 'between' | 'done'

const TIER_LABEL: Record<Tier, string> = { common: 'Typical', uncommon: 'Unusual', rare: 'Anomaly', legendary: 'Outlier' }
const BEST_KEY = 'outlier-best'
const POINTS: Record<Tier, number> = { common: 10, uncommon: 25, rare: 50, legendary: 100 }

export default function Outlier() {
  const [phase, setPhase] = useState<Phase>('intro')
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [round, setRound] = useState(0)
  const [roundSeconds, setRoundSeconds] = useState(25)
  const [timeLeft, setTimeLeft] = useState(25)
  const [count, setCount] = useState(3)
  const [found, setFound] = useState<Found[][]>([])
  const [input, setInput] = useState('')
  const [flash, setFlash] = useState<{ text: string; kind: 'miss' | 'dupe' } | null>(null)
  const [boards, setBoards] = useState<Boards | null>(null)
  const [boardTab, setBoardTab] = useState<'today' | 'allTime'>('today')
  const [best, setBest] = useState(0)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [nameMsg, setNameMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const token = useRef('')
  const day = useRef('')
  const answerMaps = useRef<Record<string, AnswerMap>>({})
  const misses = useRef<Record<string, string[]>>({})
  const raw = useRef<Record<string, string[]>>({})
  const deadline = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const loadBoards = useCallback(async () => {
    try {
      const res = await fetch('/api/outlier/leaderboard', { cache: 'no-store' })
      setBoards(await res.json())
    } catch { setBoards({ enabled: false, today: [], allTime: [] }) }
  }, [])

  useEffect(() => {
    loadBoards()
    try { setBest(Number(localStorage.getItem(BEST_KEY)) || 0) } catch {}
  }, [loadBoards])

  const total = found.flat().reduce((s, f) => s + f.points, 0)

  const start = async () => {
    setError('')
    try {
      const res = await fetch('/api/outlier/start', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not start a game.')
      // download each prompt's answer file (cached by the browser and Vercel)
      const files = await Promise.all((data.prompts as Prompt[]).map(async p => {
        if (answerMaps.current[p.id]) return
        const r = await fetch(`/api/outlier/answers/${p.id}`)
        if (!r.ok) throw new Error('Could not load the game. Try again.')
        answerMaps.current[p.id] = parseAnswerFile(await r.text())
      }))
      void files
      token.current = data.token
      day.current = data.day
      raw.current = {}
      misses.current = {}
      setPrompts(data.prompts)
      setRoundSeconds(data.roundSeconds)
      setFound(data.prompts.map(() => []))
      setRound(0)
      setSubmitted(false)
      setNameMsg('')
      setCount(3)
      setPhase('countdown')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start a game.')
    }
  }

  // 3-2-1 countdown
  useEffect(() => {
    if (phase !== 'countdown') return
    if (count === 0) { beginRound(0); return }
    const t = setTimeout(() => setCount(c => c - 1), 700)
    return () => clearTimeout(t)
  }, [phase, count]) // eslint-disable-line react-hooks/exhaustive-deps

  const beginRound = (i: number) => {
    setRound(i)
    setInput('')
    deadline.current = Date.now() + roundSeconds * 1000
    setTimeLeft(roundSeconds)
    setPhase('playing')
    setTimeout(() => inputRef.current?.focus(), 30)
  }

  // round timer
  useEffect(() => {
    if (phase !== 'playing') return
    const t = setInterval(() => {
      const left = Math.max(0, (deadline.current - Date.now()) / 1000)
      setTimeLeft(left)
      if (left <= 0) {
        clearInterval(t)
        setPhase('between')
      }
    }, 100)
    return () => clearInterval(t)
  }, [phase])

  // short pause between rounds
  useEffect(() => {
    if (phase !== 'between') return
    const t = setTimeout(() => {
      if (round + 1 < prompts.length) beginRound(round + 1)
      else finish()
    }, 1600)
    return () => clearTimeout(t)
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    setPhase('done')
    // send the answers that didn't count, so missing ones can be added
    if (Object.keys(misses.current).length) {
      fetch('/api/outlier/misses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.current, misses: misses.current }),
        keepalive: true,
      }).catch(() => {})
    }
    const final = found.flat().reduce((s, f) => s + f.points, 0)
    if (final > best) {
      setBest(final)
      try { localStorage.setItem(BEST_KEY, String(final)) } catch {}
    }
    loadBoards()
  }

  const showFlash = (text: string, kind: 'miss' | 'dupe') => {
    setFlash({ text, kind })
    setTimeout(() => setFlash(f => (f?.text === text ? null : f)), 900)
  }

  const guess = (e: React.FormEvent) => {
    e.preventDefault()
    const answer = input.trim()
    if (!answer || phase !== 'playing') return
    setInput('')
    const p = prompts[round]
    const list = (raw.current[p.id] ??= [])
    if (list.length >= 40) return
    list.push(answer)
    let hit: [number, keyof typeof TIER_CODES] | undefined
    const answers = answerMaps.current[p.id]
    for (const k of lookupKeys(answer)) {
      hit = answers?.get(answerHash(p.id, k))
      if (hit) break
    }
    if (!hit) {
      ;(misses.current[p.id] ??= []).push(answer)
      return showFlash(answer, 'miss')
    }
    const [idx, code] = hit
    const tier = TIER_CODES[code]
    const key = String(idx)
    if (found[round].some(f => f.key === key)) return showFlash(answer, 'dupe')
    setFound(prev => {
      const next = prev.map(r => r.slice())
      next[round].unshift({ key, label: answer, tier, points: POINTS[tier] })
      return next
    })
  }

  const list = boards ? boards[boardTab] : []
  const qualifies = (rows: Row[]) => total > 0 && (rows.length < 10 || total > rows[rows.length - 1].score)
  const canSubmit = !!boards?.enabled && !submitted && (qualifies(boards.today) || qualifies(boards.allTime))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setNameMsg('')
    try {
      const res = await fetch('/api/outlier/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.current, name, answers: raw.current }),
      })
      const data = await res.json()
      if (!res.ok) { setNameMsg(data.error || 'Could not save your score.'); return }
      setSubmitted(true)
      setBoards({ enabled: true, today: data.today, allTime: data.allTime })
    } catch {
      setNameMsg('Could not save your score.')
    } finally {
      setSubmitting(false)
    }
  }

  const rarest = found.flat().sort((a, b) => b.points - a.points)[0]

  const Board = (
    <div className="ob-board">
      <div className="ob-board-tabs" role="tablist">
        <button role="tab" aria-selected={boardTab === 'today'} className={boardTab === 'today' ? 'on' : ''} onClick={() => setBoardTab('today')}>Today</button>
        <button role="tab" aria-selected={boardTab === 'allTime'} className={boardTab === 'allTime' ? 'on' : ''} onClick={() => setBoardTab('allTime')}>All time</button>
      </div>
      {!boards ? (
        <p className="ob-muted">Loading scores…</p>
      ) : !boards.enabled ? (
        <p className="ob-muted">The leaderboard is offline right now, but you can still play.</p>
      ) : list.length === 0 ? (
        <p className="ob-muted">No scores yet. Be the first!</p>
      ) : (
        <ol className="ob-rows">
          {list.map((r, i) => (
            <li key={`${r.name}-${i}`}>
              <span className="ob-rank">{i + 1}</span>
              <span className="ob-name">{r.name}</span>
              <span className="ob-score">{r.score}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )

  if (phase === 'intro') {
    return (
      <div className="ob">
        <p className="ob-lede">
          Five prompts, 25 seconds each. Type as many answers as you can, and the rarer the answer, the more it&apos;s worth. Everyone gets the same prompts each day.
        </p>
        <div className="ob-tiers">
          {(['common', 'uncommon', 'rare', 'legendary'] as Tier[]).map(t => (
            <span key={t} className={`ob-chip t-${t}`}>{TIER_LABEL[t]} · {t === 'common' ? 10 : t === 'uncommon' ? 25 : t === 'rare' ? 50 : 100}</span>
          ))}
        </div>
        <div className="ob-actions">
          <button className="ob-btn" onClick={start}>Play today&apos;s game</button>
          {best > 0 && <span className="ob-muted">Your best: {best}</span>}
        </div>
        {error && <p className="ob-error">{error}</p>}
        {Board}
      </div>
    )
  }

  if (phase === 'countdown') {
    return (
      <div className="ob ob-center">
        <div key={count} className="ob-count">{count || 'Go!'}</div>
      </div>
    )
  }

  if (phase === 'playing' || phase === 'between') {
    const p = prompts[round]
    const roundFound = found[round] ?? []
    return (
      <div className="ob">
        <div className="ob-hud">
          <span>Round {round + 1} of {prompts.length}</span>
          <span className="ob-total">{total} pts</span>
        </div>
        <div className="ob-timer"><span style={{ transform: `scaleX(${timeLeft / roundSeconds})` }} className={timeLeft < 6 ? 'low' : ''} /></div>
        <h2 className="ob-prompt">{p.text}</h2>
        {phase === 'playing' ? (
          <form onSubmit={guess} className="ob-form">
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="on"
              spellCheck
              placeholder="Type an answer and press Enter"
              aria-label="Your answer"
              className={flash ? `ob-input shake-${flash.kind}` : 'ob-input'}
            />
            <span className="ob-secs">{Math.ceil(timeLeft)}s</span>
          </form>
        ) : (
          <p className="ob-roundend">Time! +{roundFound.reduce((s, f) => s + f.points, 0)} this round</p>
        )}
        <p className="ob-flash" aria-live="polite">
          {flash ? (flash.kind === 'dupe' ? `Already got ${flash.text}` : `“${flash.text}” doesn't count`) : ' '}
        </p>
        <div className="ob-found">
          {roundFound.map(f => (
            <span key={f.key} className={`ob-chip t-${f.tier} pop`}>{f.label} <b>+{f.points}</b></span>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="ob">
      <div className="ob-final">
        <span className="ob-muted">Final score</span>
        <strong>{total}</strong>
        {rarest && <span className="ob-muted">Rarest find: <b className={`t-text-${rarest.tier}`}>{rarest.label}</b> ({TIER_LABEL[rarest.tier]})</span>}
      </div>
      <ul className="ob-recap">
        {prompts.map((p, i) => (
          <li key={p.id}>
            <span>{p.text}</span>
            <span>{found[i].length} found · {found[i].reduce((s, f) => s + f.points, 0)} pts</span>
          </li>
        ))}
      </ul>
      {canSubmit && (
        <form onSubmit={submit} className="ob-namebox">
          <label htmlFor="ob-name">You made the leaderboard! Pick a name to show:</label>
          <div className="ob-namerow">
            <input id="ob-name" value={name} onChange={e => setName(e.target.value)} maxLength={16} placeholder="Your name or a nickname" className="ob-input" autoComplete="off" />
            <button className="ob-btn" disabled={submitting || name.trim().length < 3}>{submitting ? 'Saving…' : 'Save'}</button>
          </div>
          {nameMsg && <p className="ob-error">{nameMsg}</p>}
          <p className="ob-muted ob-small">Keep it friendly. Inappropriate names are blocked automatically.</p>
        </form>
      )}
      {submitted && <p className="ob-success">You&apos;re on the board!</p>}
      <div className="ob-actions">
        <button className="ob-btn" onClick={start}>Play again</button>
        <span className="ob-muted">Your best: {Math.max(best, total)}</span>
      </div>
      {Board}
    </div>
  )
}
