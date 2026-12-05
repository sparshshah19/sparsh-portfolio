'use client'
import Image from 'next/image'
import { useRef, useState } from 'react'

// Wiggles on hover (CSS); on mouse-off it hops and does a full spin.
export default function Sticker() {
  const [bye, setBye] = useState(0)
  const t = useRef<ReturnType<typeof setTimeout>>()
  const leave = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    clearTimeout(t.current)
    setBye(b => b + 1)
    t.current = setTimeout(() => setBye(0), 800)
  }
  return (
    <Image
      key={bye ? `bye-${bye}` : 'still'}
      src="/sparsh-sticker.png"
      alt="Illustrated portrait of Sparsh"
      width={84}
      height={84}
      className={`sticker${bye ? ' sticker-bye' : ''}`}
      onMouseLeave={leave}
      priority
    />
  )
}
