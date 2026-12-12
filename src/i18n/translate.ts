import en from './en'
import vi from './vi'

import type { Lang } from '@/types'
export type { Lang }
export const LANGS: readonly Lang[] = ['en', 'vi']

export const dictionaries = { en, vi } as const

export type Dictionaries = typeof en
export type Namespace = keyof Dictionaries
/** `<key>_one` entries are optional singular variants of `<key>`, picked by `translate` (never used directly). */
export type BaseKey<K> = Exclude<K & string, `${string}_one`>
export type TKey<N extends Namespace> = BaseKey<keyof Dictionaries[N]>
/** A translation of an English namespace: every key, without needing the singular variants. */
export type TranslationOf<T> = Record<BaseKey<keyof T>, string>
export type TVars = Record<string, string | number>

/** Replace `{name}` placeholders; unknown placeholders are left as-is. */
export function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  )
}

function lookup(lang: Lang, ns: string, key: string): string | undefined {
  const table = (dictionaries[lang] as Record<string, Record<string, string> | undefined>)[ns]
  const value = table?.[key]
  return typeof value === 'string' ? value : undefined
}

/**
 * Translate with fallback: requested language, then English, then the key itself.
 * When `vars.count` is 1, `<key>_one` is preferred in languages that define it.
 */
export function translate(lang: Lang, ns: string, key: string, vars?: TVars): string {
  const one = String(vars?.count) === '1'
  const find = (l: Lang) => (one ? lookup(l, ns, `${key}_one`) : undefined) ?? lookup(l, ns, key)
  const template = find(lang) ?? find('en') ?? key
  return interpolate(template, vars)
}
