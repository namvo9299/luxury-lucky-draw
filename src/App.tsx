import { useState, type ComponentType } from 'react'
import { Toaster } from '@/components/common'
import { AppLayout } from '@/components/layout'
import { I18nProvider, type Lang } from '@/i18n'
import { useRoute, type RoutePath } from '@/router'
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

export default function App() {
  // Temporary: the store (built later) will own prefs.lang.
  const [lang, setLang] = useState<Lang>('en')
  const route = useRoute()
  const Page = route === '/stage' ? null : PAGES[route]

  return (
    <I18nProvider lang={lang}>
      {Page ? (
        <AppLayout lang={lang} onLangChange={setLang}>
          <Page />
        </AppLayout>
      ) : (
        <StagePage />
      )}
      <Toaster />
    </I18nProvider>
  )
}
