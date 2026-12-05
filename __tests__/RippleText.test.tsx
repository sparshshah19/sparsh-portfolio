import { render, screen, act, fireEvent } from '@testing-library/react'
import RippleText from '@/components/RippleText'

describe('RippleText', () => {
  it('never scrambles the text, and ripples on load and on hover', () => {
    jest.useFakeTimers()
    render(<RippleText text="Hey, I'm Sparsh" />)
    const h1 = screen.getByRole('heading', { name: "Hey, I'm Sparsh" })
    expect(h1.textContent).toBe("Hey, I'm Sparsh")
    expect(h1).toHaveClass('wave')
    act(() => { jest.advanceTimersByTime(3000) })
    expect(h1).not.toHaveClass('wave')
    expect(h1.textContent).toBe("Hey, I'm Sparsh")
    fireEvent.mouseEnter(h1)
    expect(h1).toHaveClass('wave')
    expect(h1.textContent).toBe("Hey, I'm Sparsh")
    jest.useRealTimers()
  })
})
