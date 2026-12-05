import { render, screen } from '@testing-library/react'
import SurrenderPost from '@/app/writing/surrender/page'
import Page from '@/app/page'
import WritingPage from '@/app/writing/page'

describe('Writing: surrender', () => {
  it('renders the title', () => {
    render(<SurrenderPost />)
    expect(screen.getByRole('heading', { level: 1, name: 'Qualities I Want to Bring in My Life: Surrender' })).toBeInTheDocument()
  })
  it('renders a back link to home', () => {
    render(<SurrenderPost />)
    expect(screen.getByText(/← back/i)).toBeInTheDocument()
  })
  it('is listed on the Writing page, which the homepage links to', () => {
    render(<Page />)
    expect(screen.getByRole('link', { name: /Writing/ })).toHaveAttribute('href', '/writing')
    render(<WritingPage />)
    expect(screen.getByText('Qualities I Want to Bring in My Life: Surrender').closest('a')).toHaveAttribute('href', '/writing/surrender')
  })
})
