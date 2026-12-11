/* eslint-disable react-refresh/only-export-components */
import { forwardRef, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

export const ROUTES = [
  '/',
  '/participants',
  '/prizes',
  '/draw',
  '/winners',
  '/settings',
  '/stage',
] as const

export type RoutePath = (typeof ROUTES)[number]

/** Map any path to a known route; unknown paths resolve to the dashboard. */
export function resolveRoute(path: string): RoutePath {
  const clean = path.split(/[?#]/)[0]?.replace(/\/+$/, '') || '/'
  return (ROUTES as readonly string[]).includes(clean) ? (clean as RoutePath) : '/'
}

function readPath(): string {
  if (typeof window === 'undefined') return '/'
  const raw = window.location.hash.replace(/^#/, '')
  return raw.startsWith('/') ? raw : '/' + raw
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** Current resolved route, re-rendering on hash changes. */
export function useRoute(): RoutePath {
  const path = useSyncExternalStore(subscribe, readPath, () => '/')
  return resolveRoute(path)
}

export function navigate(path: string): void {
  const target = '#' + (path.startsWith('/') ? path : '/' + path)
  if (window.location.hash === target) return
  window.location.hash = target
}

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, onClick, ...props },
  ref,
) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
  return <a ref={ref} href={'#' + to} onClick={handleClick} {...props} />
})
