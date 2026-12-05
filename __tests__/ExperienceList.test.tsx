import { render, screen } from '@testing-library/react'
import ExperienceList from '@/components/ExperienceList'

describe('ExperienceList', () => {
  it('renders each role with company and location', () => {
    render(<ExperienceList />)
    expect(screen.getByText('Data Science Intern')).toBeInTheDocument()
    expect(screen.getByText('Data Analyst Intern')).toBeInTheDocument()
    expect(screen.getByText('Analytics Engineer Intern')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mackenzie Investments' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Super.com' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Modern Niagara' })).toBeInTheDocument()
    expect(screen.getByText('Toronto, ON')).toBeInTheDocument()
    expect(screen.getByText('San Francisco, CA')).toBeInTheDocument()
    expect(screen.getByText('Vaughan, ON')).toBeInTheDocument()
  })

  it('marks Mackenzie as incoming', () => {
    render(<ExperienceList />)
    expect(screen.getAllByText('Incoming')).toHaveLength(1)
    expect(screen.getByText('Winter 2027')).toBeInTheDocument()
  })
})
