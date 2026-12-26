import { Gift, LayoutDashboard, Settings, Sparkles, Trophy, Users, type LucideIcon } from 'lucide-react'
import type { TKey } from '@/i18n'
import type { RoutePath } from '@/router'

export interface NavItem {
  to: RoutePath
  label: TKey<'nav'>
  /** Visible text in the bottom bar; must be contained in `label`, which stays the accessible name. */
  shortLabel?: TKey<'nav'>
  icon: LucideIcon
  /** Where the item lives in the compact layout: the bottom bar or its More sheet. */
  compact: 'bar' | 'more'
}

/** Pages in navigation order, shared by the sidebar and the bottom bar. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'dashboard', icon: LayoutDashboard, compact: 'bar' },
  { to: '/participants', label: 'participants', shortLabel: 'participantsShort', icon: Users, compact: 'bar' },
  { to: '/prizes', label: 'prizes', icon: Gift, compact: 'more' },
  { to: '/draw', label: 'luckyDraw', shortLabel: 'luckyDrawShort', icon: Sparkles, compact: 'bar' },
  { to: '/winners', label: 'winners', shortLabel: 'winnersShort', icon: Trophy, compact: 'bar' },
  { to: '/settings', label: 'settings', icon: Settings, compact: 'more' },
]
