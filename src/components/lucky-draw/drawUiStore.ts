// Draw-screen UI state shared by the stage and the operator panel. Not persisted.
import { create } from 'zustand'

export interface DrawUiState {
  /** Requested winners per draw (clamped to 1..remaining where used). */
  batchSize: number
  /** Welcome view dismissed during this page session. */
  welcomeDismissed: boolean
  /** A reveal animation is running (prize switching is blocked). */
  animating: boolean
  setBatchSize: (n: number) => void
  dismissWelcome: () => void
  setAnimating: (animating: boolean) => void
}

export const useDrawUiStore = create<DrawUiState>((set) => ({
  batchSize: 1,
  welcomeDismissed: false,
  animating: false,
  setBatchSize: (n) => set({ batchSize: Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1 }),
  dismissWelcome: () => set({ welcomeDismissed: true }),
  setAnimating: (animating) => set({ animating }),
}))

/** Batch size actually used: 1..remaining (1 when nothing remains). */
export function clampBatchSize(requested: number, remaining: number): number {
  return Math.max(1, Math.min(Math.floor(requested) || 1, Math.max(1, remaining)))
}
