// Backup export/import (SPEC §7):
// { format: 'luckydraw-backup', schemaVersion, exportedAt, state, images: { [id]: { mime, base64 } } }
import { CURRENT_SCHEMA_VERSION } from '@/constants'
import type { EventState, ID, Result } from '@/types'
import { nowIso } from '@/utils/dates'
import { err, ok } from '@/utils/result'
import type { StorageAdapter } from './db'
import { migrate } from './migrations'

export const BACKUP_FORMAT = 'luckydraw-backup'

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  schemaVersion: number
  exportedAt: string
  state: EventState
  images: Record<ID, { mime: string; base64: string }>
}

export interface ParsedBackup {
  state: EventState
  images: { id: ID; blob: Blob }[]
}

/** Ids of the stored files the state uses (event logo, background and music, prize images), without duplicates. */
export function referencedImageIds(state: EventState): ID[] {
  const ids = new Set<ID>()
  const { logoImageId, backgroundImageId, musicId } = state.event
  for (const id of [logoImageId, backgroundImageId, musicId]) if (id) ids.add(id)
  for (const p of state.prizes) if (p.imageId) ids.add(p.imageId)
  return [...ids]
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Serializes the state plus every referenced image that exists in storage. */
export async function exportBackup(state: EventState, storage: StorageAdapter, now: string = nowIso()): Promise<Blob> {
  const images: BackupFile['images'] = {}
  for (const id of referencedImageIds(state)) {
    const blob = await storage.getImage(id)
    if (!blob) continue
    images[id] = { mime: blob.type || 'application/octet-stream', base64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())) }
  }
  const file: BackupFile = { format: BACKUP_FORMAT, schemaVersion: CURRENT_SCHEMA_VERSION, exportedAt: now, state, images }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Validates a backup file's text, migrates its state and decodes its images. */
export async function parseBackup(fileText: string): Promise<Result<ParsedBackup, string>> {
  let raw: unknown
  try {
    raw = JSON.parse(fileText)
  } catch {
    return err('This file is not a valid backup (it is not JSON).')
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) return err('This file is not a Lucky Draw backup.')
  const version = raw.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return err('This backup is missing a valid schema version.')
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    return err(
      `This backup was made by a newer version of the app (schema ${version}; this app supports up to ${CURRENT_SCHEMA_VERSION}). Please update the app.`,
    )
  }
  const migrated = migrate(raw.state)
  if (!migrated.ok) return err(`This backup's data could not be read. ${migrated.error}`)

  const images: ParsedBackup['images'] = []
  const rawImages = raw.images ?? {}
  if (!isRecord(rawImages)) return err('This backup has an invalid images section.')
  for (const [id, entry] of Object.entries(rawImages)) {
    if (!isRecord(entry) || typeof entry.mime !== 'string' || typeof entry.base64 !== 'string' || id === '') {
      return err(`This backup has an invalid image entry "${id}".`)
    }
    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = base64ToBytes(entry.base64)
    } catch {
      return err(`This backup has a corrupted image "${id}".`)
    }
    images.push({ id, blob: new Blob([bytes], { type: entry.mime }) })
  }
  return ok({ state: migrated.value, images })
}

/**
 * Replaces all stored data (state and images, with their original ids) with a parsed
 * backup, whatever another window saved meanwhile. One transaction: if it fails, the
 * previous data is untouched. Resolves with the new revision.
 */
export function restoreBackup(storage: StorageAdapter, parsed: ParsedBackup): Promise<number> {
  return storage.replaceAll(parsed.state, parsed.images)
}
