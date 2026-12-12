import { useSyncExternalStore } from 'react'

/** The stage is designed for this size; its text sizes are capped there. */
const DESIGN_WIDTH = 1920
const DESIGN_HEIGHT = 1080

/** Zoom that keeps the 1920×1080 proportions on larger screens (4K → 2). Never below 1. */
export function stageScale(width: number, height: number): number {
  return Math.max(1, Math.min(width / DESIGN_WIDTH, height / DESIGN_HEIGHT))
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

/** `stageScale` of the window, updated on resize. */
export function useStageScale(): number {
  return useSyncExternalStore(subscribe, () => stageScale(window.innerWidth, window.innerHeight))
}
