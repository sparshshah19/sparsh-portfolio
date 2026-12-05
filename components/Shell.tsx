import Image from 'next/image'
import Sunset from './Sunset'
import SunCursor from './SunCursor'
import Nav from './Nav'
import ScrambleText from './ScrambleText'

export default function Shell({ title, avatar = false, children }: { title?: string; avatar?: boolean; children: React.ReactNode }) {
  return (
    <main className="shell">
      <Sunset />
      <SunCursor />
      <Nav />

      {title && (
        <div className="shell-title">
          {avatar && (
            <Image src="/sparsh-sticker.png" alt="Illustrated portrait of Sparsh" width={84} height={84} className="sticker" priority />
          )}
          <ScrambleText text={title} style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: 'italic', fontWeight: 400, fontSize: 'clamp(30px, 4.2vw, 36px)', lineHeight: 1.15, margin: 0 }} />
        </div>
      )}

      {children}
    </main>
  )
}
