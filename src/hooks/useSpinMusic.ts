import { useEffect } from 'react'
import { decodeMusic, getSoundEngine, loadBuiltInMusic, type MusicTrack } from '@/services/sound'
import { useEventStore } from '@/store/eventStore'
import type { ID } from '@/types'

/** The last decoded file: pages that use it come and go. */
let decoded: { id: ID; track: MusicTrack } | undefined

async function loadTrack(musicId: ID | undefined): Promise<MusicTrack | undefined> {
  if (musicId !== undefined) {
    if (decoded?.id === musicId) return decoded.track
    try {
      const file = await useEventStore.getState().getImage(musicId)
      const track = file && (await decodeMusic(file))
      if (track) {
        decoded = { id: musicId, track }
        return track
      }
    } catch {
      // unreadable: the built-in music plays instead
    }
  }
  return loadBuiltInMusic()
}

/** Keeps the sound engine's music in line with the settings (`enabled` false: none). */
export function useSpinMusic(enabled: boolean): void {
  const musicId = useEventStore((s) => s.data.event.musicId)
  useEffect(() => {
    const engine = getSoundEngine()
    if (!enabled) {
      engine.setMusic(undefined)
      return
    }
    let stale = false
    void loadTrack(musicId).then((track) => {
      if (!stale) engine.setMusic(track)
    })
    return () => {
      stale = true
    }
  }, [enabled, musicId])
}
