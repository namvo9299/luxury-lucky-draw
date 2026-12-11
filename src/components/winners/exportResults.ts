// Builds an Excel export from the current state and downloads it. Shared by the
// winners, dashboard and settings pages.
import {
  buildFullResultsWorkbook,
  buildParticipantsWorkbook,
  buildWinnersByPrizeWorkbook,
  buildWinnersWorkbook,
  downloadWorkbook,
  exportFileName,
  type ExportKind,
} from '@/services/export'
import type { EventState } from '@/types'

/** Downloads the workbook of `kind` and returns its file name. Throws if building fails. */
export function exportResults(kind: ExportKind, state: EventState, now: Date = new Date()): string {
  const wb =
    kind === 'winners'
      ? buildWinnersWorkbook(state)
      : kind === 'winners-by-prize'
        ? buildWinnersByPrizeWorkbook(state)
        : kind === 'full-results'
          ? buildFullResultsWorkbook(state, now.toISOString())
          : buildParticipantsWorkbook(state)
  const fileName = exportFileName(state.event.name, kind, now)
  downloadWorkbook(wb, fileName)
  return fileName
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
