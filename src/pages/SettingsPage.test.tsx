import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SettingsPage from '@/pages/SettingsPage'
import { loadDemoEvent } from '@/components/dashboard/loadDemo'
import { renderWithI18n, resetStore } from '@/components/winners/testUtils'
import * as exportsModule from '@/services/export'
import { useEventStore } from '@/store/eventStore'

vi.mock('@/services/export', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/export')>()
  return { ...actual, downloadBlob: vi.fn(), downloadWorkbook: vi.fn() }
})

const state = () => useEventStore.getState().data

describe('SettingsPage', () => {
  beforeEach(async () => {
    await resetStore()
    vi.clearAllMocks()
  })

  it('always shows the storage notice and a save error banner when present', () => {
    renderWithI18n(<SettingsPage />)
    const notice = screen.getByRole('region', { name: 'Where your data lives' })
    expect(within(notice).getByText(/stored only in this browser on this device/)).toBeInTheDocument()
    expect(within(notice).getByText(/not a centralized database/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    act(() => useEventStore.setState({ lastSaveError: 'Quota exceeded.' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Changes are not being saved')
    expect(screen.getByRole('alert')).toHaveTextContent('Quota exceeded.')
  })

  it('sets the spin time, the background and the music', async () => {
    const user = userEvent.setup()
    renderWithI18n(<SettingsPage />)
    act(() => screen.getByRole('slider', { name: 'Spin time' }).focus())
    await user.keyboard('{ArrowRight}')
    expect(state().prefs.spinSeconds).toBe(5)
    expect(screen.getByTestId('spin-seconds')).toHaveTextContent('5 s')

    await user.upload(screen.getByLabelText('Stage background'), new File(['x'], 'office.png', { type: 'image/png' }))
    expect(await screen.findByRole('button', { name: 'Remove image' })).toBeInTheDocument()
    expect(state().event.backgroundImageId).toBeDefined()

    expect(screen.getByTestId('music-name')).toHaveTextContent('Built-in music')
    await user.upload(screen.getByLabelText('Upload music'), new File(['x'], 'song.mp3', { type: 'audio/mpeg' }))
    await waitFor(() => expect(screen.getByTestId('music-name')).toHaveTextContent('song.mp3'))
    const remove = screen.getByRole('button', { name: 'Use built-in music' })
    await waitFor(() => expect(remove).toBeEnabled())
    await user.click(remove)
    await waitFor(() => expect(state().event.musicId).toBeUndefined())

    await user.click(screen.getByRole('switch', { name: 'Music while spinning' }))
    expect(state().prefs.musicOn).toBe(false)
    expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled()
  })

  it('saves the event name on blur and persists it', async () => {
    const user = userEvent.setup()
    renderWithI18n(<SettingsPage />)
    const name = screen.getByLabelText('Event name')
    await user.clear(name)
    await user.type(name, 'Gala Night 2026')
    expect(state().event.name).toBe('Year End Gala')
    await user.tab()
    expect(state().event.name).toBe('Gala Night 2026')
    expect(await screen.findByText('Event details saved')).toBeInTheDocument()
    await act(async () => {
      await useEventStore.getState().flushPersist()
    })
    expect(name).toHaveValue('Gala Night 2026')
  })

  it('rejects an empty event name', async () => {
    const user = userEvent.setup()
    renderWithI18n(<SettingsPage />)
    await user.clear(screen.getByLabelText('Event name'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Event name cannot be empty.')).toBeInTheDocument()
    expect(state().event.name).toBe('Year End Gala')
  })

  it('toggles welcome screen and sound prefs', async () => {
    const user = userEvent.setup()
    renderWithI18n(<SettingsPage />)
    await user.click(screen.getByRole('switch', { name: 'Show welcome screen' }))
    expect(state().event.showWelcome).toBe(true)
    await user.click(screen.getByRole('switch', { name: 'Sound effects' }))
    expect(state().prefs.soundOn).toBe(false)
    await user.click(screen.getByRole('combobox', { name: 'Language' }))
    await user.click(await screen.findByRole('option', { name: 'Tiếng Việt' }))
    expect(state().prefs.lang).toBe('vi')
  })

  it('exports a backup and restores it after confirming', async () => {
    const user = userEvent.setup()
    act(() => {
      loadDemoEvent()
    })
    renderWithI18n(<SettingsPage />)
    await user.click(screen.getByRole('button', { name: 'Export backup' }))
    await waitFor(() => expect(exportsModule.downloadBlob).toHaveBeenCalledTimes(1))
    const [blob, fileName] = vi.mocked(exportsModule.downloadBlob).mock.calls[0]!
    expect(fileName).toMatch(/^year-end-gala-2026_backup_\d{8}-\d{4}\.json$/)

    await act(async () => {
      await useEventStore.getState().resetApplication()
    })
    expect(state().participants).toHaveLength(0)

    const file = new File([await blob.text()], fileName, { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import backup', { selector: 'input' }), file)
    const dialog = await screen.findByRole('dialog', { name: 'Replace all data with this backup?' })
    expect(state().participants).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Replace data' }))
    await waitFor(() => expect(state().participants).toHaveLength(60))
    expect(state().prizes).toHaveLength(5)
    expect(state().audit.at(-1)?.action).toBe('import-backup')
    expect(await screen.findByText('Backup restored. Participants: 60, prizes: 5, winners: 0.')).toBeInTheDocument()
  })

  it('reports an invalid backup file with a translated error', async () => {
    const user = userEvent.setup()
    renderWithI18n(<SettingsPage />)
    const file = new File(['not json'], 'oops.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import backup', { selector: 'input' }), file)
    const dialog = await screen.findByRole('dialog', { name: 'Replace all data with this backup?' })
    await user.click(within(dialog).getByRole('button', { name: 'Replace data' }))
    expect(await screen.findByText('This file is not a valid backup (it is not JSON).')).toBeInTheDocument()
  })

  it('starts a new event keeping participants when the switch is on', async () => {
    const user = userEvent.setup()
    act(() => {
      loadDemoEvent()
    })
    renderWithI18n(<SettingsPage />)
    await user.click(screen.getByRole('button', { name: 'Start new event' }))
    const dialog = await screen.findByRole('dialog', { name: 'Start a new event?' })
    const keep = within(dialog).getByRole('switch', { name: 'Keep participant list' })
    expect(keep).toBeChecked()
    const confirm = within(dialog).getByRole('button', { name: 'Start new event' })
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByRole('textbox'), 'NEW EVENT')
    await user.click(confirm)
    await waitFor(() => expect(state().prizes).toHaveLength(0))
    expect(state().participants).toHaveLength(60)
    expect(state().event.name).toBe('Year End Gala')
  })

  it('starts a new event without participants when the switch is off', async () => {
    const user = userEvent.setup()
    act(() => {
      loadDemoEvent()
    })
    renderWithI18n(<SettingsPage />)
    await user.click(screen.getByRole('button', { name: 'Start new event' }))
    const dialog = await screen.findByRole('dialog', { name: 'Start a new event?' })
    await user.click(within(dialog).getByRole('switch', { name: 'Keep participant list' }))
    await user.type(within(dialog).getByRole('textbox'), 'NEW EVENT')
    await user.click(within(dialog).getByRole('button', { name: 'Start new event' }))
    await waitFor(() => expect(state().prizes).toHaveLength(0))
    expect(state().participants).toHaveLength(0)
  })

  it('resets the application only after typing RESET', async () => {
    const user = userEvent.setup()
    act(() => {
      loadDemoEvent()
    })
    renderWithI18n(<SettingsPage />)
    await user.click(screen.getByRole('button', { name: 'Reset application' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reset the application?' })
    const confirm = within(dialog).getByRole('button', { name: 'Delete everything' })
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByRole('textbox'), 'RESET')
    await user.click(confirm)
    await waitFor(() => expect(state().participants).toHaveLength(0))
  })

  it('loads demo data after confirming', async () => {
    const user = userEvent.setup()
    renderWithI18n(<SettingsPage />)
    await user.click(screen.getByRole('button', { name: 'Load demo data' }))
    const dialog = await screen.findByRole('dialog', { name: 'Load demo data' })
    await user.click(within(dialog).getByRole('button', { name: 'Load demo data' }))
    expect(state().participants).toHaveLength(60)
  })
})
