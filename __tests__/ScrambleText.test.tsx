import { render, screen, act } from '@testing-library/react'
import ScrambleText from '@/components/ScrambleText'

describe('ScrambleText', () => {
  it('scrambles on load, then settles on the real text', () => {
    jest.useFakeTimers()
    render(<ScrambleText text="Hey, I'm Sparsh" />)
    const h1 = screen.getByRole('heading', { name: "Hey, I'm Sparsh" })
    act(() => { jest.advanceTimersByTime(100) })
    expect(h1.textContent).not.toBe("Hey, I'm Sparsh")
    act(() => { jest.advanceTimersByTime(3000) })
    expect(h1.textContent).toBe("Hey, I'm Sparsh")
    jest.useRealTimers()
  })
})
