import { useEffect, useRef, type ComponentType } from 'react'
import { Toaster, toast } from '@/components/common'
import { AppLayout } from '@/components/layout'
import { StorageRecoveryDialog } from '@/components/layout/StorageRecoveryDialog'
import { I18nProvider, useT, type Lang } from '@/i18n'
import { useRoute, type RoutePath } from '@/router'
import { useEventStore } from '@/store/eventStore'
import DashboardPage from '@/pages/DashboardPage'
import ParticipantsPage from '@/pages/ParticipantsPage'
import PrizesPage from '@/pages/PrizesPage'
import LuckyDrawPage from '@/pages/LuckyDrawPage'
import WinnersPage from '@/pages/WinnersPage'
import SettingsPage from '@/pages/SettingsPage'
import StagePage from '@/pages/StagePage'

const PAGES: Record<Exclude<RoutePath, '/stage'>, ComponentType> = {
  '/': DashboardPage,
  '/participants': ParticipantsPage,
  '/prizes': PrizesPage,
  '/draw': LuckyDrawPage,
  '/winners': WinnersPage,
  '/settings': SettingsPage,
}

function LoadingScreen() {
  const t = useT('common')
  return (
    <div role="status" aria-label={t('loading')} className="flex h-dvh w-full items-center justify-center bg-canvas">
      <span aria-hidden className="size-6 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
    </div>
  )
}

/** Tells the user when an unsaved change was dropped because another window saved first. */
function ConflictNotice() {
  const t = useT('common')
  const conflictCount = useEventStore((s) => s.conflictCount)
  const reported = useRef(conflictCount)
  useEffect(() => {
    if (conflictCount === reported.current) return
    reported.current = conflictCount
    toast.error(t('changedInOtherWindow'))
  }, [conflictCount, t])
  return null
}

export default function App() {
  const hydrated = useEventStore((s) => s.hydrated)
  const lang = useEventStore((s) => s.data.prefs.lang)
  const eventName = useEventStore((s) => s.data.event.name)
  const subtitle = useEventStore((s) => s.data.event.subtitle)
  const recoveryError = useEventStore((s) => s.recoveryError)
  const corruptRaw = useEventStore((s) => s.corruptRaw)
  const route = useRoute()
  const Page = route === '/stage' ? null : PAGES[route]

  useEffect(() => {
    void useEventStore.getState().hydrate()
  }, [])

  const setLang = (next: Lang) => useEventStore.getState().updatePrefs({ lang: next })

  return (
    <I18nProvider lang={lang}>
      {!hydrated ? (
        <LoadingScreen />
      ) : Page ? (
        <AppLayout lang={lang} onLangChange={setLang} eventName={eventName || undefined} subtitle={subtitle || undefined}>
          <Page />
        </AppLayout>
      ) : (
        <StagePage />
      )}
      <StorageRecoveryDialog
        error={recoveryError}
        raw={corruptRaw}
        onStartFresh={() => useEventStore.getState().resetApplication()}
      />
      <ConflictNotice />
      <Toaster />
    </I18nProvider>
  )
}
