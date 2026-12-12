import { create } from 'zustand'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  tone: ToastTone
  message: string
  /** Stays until closed with its close button (no auto-dismiss). */
  persistent?: boolean
}

export interface ToastOptions {
  /** Keep the toast until the user closes it. */
  persistent?: boolean
}

interface ToastState {
  toasts: ToastItem[]
  push: (tone: ToastTone, message: string, options?: ToastOptions) => number
  dismiss: (id: number) => void
}

export const TOAST_DURATION_MS = 4000
const MAX_TOASTS = 5
let nextId = 1

/** Drops the oldest toasts beyond MAX_TOASTS, persistent ones only when nothing else is left to drop. */
function trim(toasts: ToastItem[]): ToastItem[] {
  const kept = [...toasts]
  while (kept.length > MAX_TOASTS) {
    const oldest = kept.findIndex((t) => !t.persistent)
    kept.splice(Math.max(0, oldest), 1)
  }
  return kept
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (tone, message, options) => {
    const id = nextId++
    const persistent = options?.persistent === true
    const item: ToastItem = persistent ? { id, tone, message, persistent } : { id, tone, message }
    set((s) => ({ toasts: trim([...s.toasts, item]) }))
    if (!persistent) setTimeout(() => get().dismiss(id), TOAST_DURATION_MS)
    return id
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = {
  success: (message: string, options?: ToastOptions) => useToastStore.getState().push('success', message, options),
  error: (message: string, options?: ToastOptions) => useToastStore.getState().push('error', message, options),
  info: (message: string, options?: ToastOptions) => useToastStore.getState().push('info', message, options),
  dismiss: (id: number) => useToastStore.getState().dismiss(id),
}
