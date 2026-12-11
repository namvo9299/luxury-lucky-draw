function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function parse(iso: string): Date | null {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Local date `yyyy-mm-dd`; '' for an invalid input. */
export function formatDate(iso: string): string {
  const d = parse(iso)
  if (!d) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** Local time `HH:mm:ss` (24h); '' for an invalid input. */
export function formatTime(iso: string): string {
  const d = parse(iso)
  if (!d) return ''
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

export function nowIso(): string {
  return new Date().toISOString()
}
