import Sunset from './Sunset'
import Sticker from './Sticker'
import SunCursor from './SunCursor'
import Nav from './Nav'
import RippleText from './RippleText'

export default function Shell({ title, avatar = false, children }: { title?: string; avatar?: boolean; children: React.ReactNode }) {
  return (
    <main className="shell">
      <Sunset />
      <SunCursor />
      <Nav />

      {title && (
        <div className="shell-title">
          {avatar && (
            <Sticker />
          )}
          <RippleText text={title} style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: 'italic', fontWeight: 400, fontSize: 'clamp(30px, 4.2vw, 36px)', lineHeight: 1.15, margin: 0 }} />
        </div>
      )}

      {children}
    </main>
  )
}
