// Deterministic roulette reel helpers (decorative only; the winner is already decided).

/** Number of name changes for a spin of `durationMs` (≈25 names/s at the start). */
export function rouletteSteps(durationMs: number): number {
  return Math.max(4, Math.round((durationMs / 1000) * 8.5))
}

/** Reel of steps + 2 names with the winner at index `steps`. Deterministic. */
export function buildReel(names: readonly string[], winnerName: string, steps: number): string[] {
  const pool = names.length > 0 ? names : [winnerName]
  const reel: string[] = []
  for (let i = 0; i < steps + 2; i++) reel.push(pool[i % pool.length] as string)
  reel[steps] = winnerName
  return reel
}

/**
 * Shuffled sample of up to `max` names for the roulette filler. Math.random is fine
 * here: the names are decoration and never influence who wins.
 */
export function sampleFillerNames(names: readonly string[], max = 80): string[] {
  const copy = names.filter((n) => n.trim() !== '')
  const k = Math.min(max, copy.length)
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(Math.random() * (copy.length - i))
    const tmp = copy[i] as string
    copy[i] = copy[j] as string
    copy[j] = tmp
  }
  return copy.slice(0, k)
}
