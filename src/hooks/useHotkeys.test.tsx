import { render, fireEvent, screen } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { useHotkeys } from './useHotkeys'

function Harness({ onSpace, onF, enabled = true }: { onSpace: () => void; onF: () => void; enabled?: boolean }) {
  useHotkeys({ ' ': onSpace, f: onF }, enabled)
  return <input aria-label="field" />
}

describe('useHotkeys', () => {
  afterEach(() => document.body.querySelectorAll('[data-test-dialog]').forEach((n) => n.remove()))

  it('fires on Space and letters case-insensitively, preventing default', () => {
    const onSpace = vi.fn()
    const onF = vi.fn()
    render(<Harness onSpace={onSpace} onF={onF} />)
    const notPrevented = fireEvent.keyDown(window, { key: ' ' })
    fireEvent.keyDown(window, { key: 'F' })
    expect(onSpace).toHaveBeenCalledTimes(1)
    expect(onF).toHaveBeenCalledTimes(1)
    expect(notPrevented).toBe(false)
  })

  it('uses the new handler for a key pressed as soon as the update is on screen', () => {
    const calls: string[] = []
    function Probe({ label }: { label: string }) {
      useHotkeys({ x: () => calls.push(label) })
      // Runs after the DOM commit and before passive effects.
      useLayoutEffect(() => {
        if (label === 'new') window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }))
      }, [label])
      return null
    }
    const { rerender } = render(<Probe label="old" />)
    rerender(<Probe label="new" />)
    expect(calls).toEqual(['new'])
  })

  it('ignores keys typed inside inputs', () => {
    const onSpace = vi.fn()
    render(<Harness onSpace={onSpace} onF={vi.fn()} />)
    fireEvent.keyDown(screen.getByLabelText('field'), { key: ' ' })
    expect(onSpace).not.toHaveBeenCalled()
  })

  it('ignores keys while a dialog is open', () => {
    const onSpace = vi.fn()
    render(<Harness onSpace={onSpace} onF={vi.fn()} />)
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('data-state', 'open')
    dialog.setAttribute('data-test-dialog', '')
    document.body.appendChild(dialog)
    fireEvent.keyDown(window, { key: ' ' })
    expect(onSpace).not.toHaveBeenCalled()
  })

  it('ignores modifier combos and does nothing when disabled', () => {
    const onF = vi.fn()
    const { rerender } = render(<Harness onSpace={vi.fn()} onF={onF} />)
    fireEvent.keyDown(window, { key: 'f', ctrlKey: true })
    expect(onF).not.toHaveBeenCalled()
    rerender(<Harness onSpace={vi.fn()} onF={onF} enabled={false} />)
    fireEvent.keyDown(window, { key: 'f' })
    expect(onF).not.toHaveBeenCalled()
  })
})
