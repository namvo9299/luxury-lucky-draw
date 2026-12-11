import { render, screen } from '@testing-library/react'
import { Button, type ButtonVariant } from './Button'

describe('Button', () => {
  it.each<ButtonVariant>(['primary', 'solid', 'ghost', 'danger'])('renders the %s variant', (variant) => {
    render(<Button variant={variant}>Go</Button>)
    const btn = screen.getByRole('button', { name: 'Go' })
    expect(btn).toHaveAttribute('data-variant', variant)
    expect(btn).toHaveAttribute('type', 'button')
  })

  it('applies size classes and renders the icon slot', () => {
    render(
      <Button size="lg" icon={<svg data-testid="icon" />}>
        Draw
      </Button>,
    )
    expect(screen.getByRole('button', { name: 'Draw' })).toHaveClass('h-12', 'uppercase')
    expect(screen.getByTestId('icon')).toBeInTheDocument()
  })

  it('is disabled and busy while loading', () => {
    render(
      <Button loading icon={<svg data-testid="icon" />}>
        Save
      </Button>,
    )
    const btn = screen.getByRole('button', { name: 'Save' })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByTestId('icon')).not.toBeInTheDocument()
  })
})
