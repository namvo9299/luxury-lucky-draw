import { useCallback, useEffect, useRef, useState } from 'react'
import { Music, Play, Square, Trash2, Upload } from 'lucide-react'
import { Button, FieldError, Label, Switch, toast } from '@/components/common'
import { useSpinMusic } from '@/hooks/useSpinMusic'
import { useT } from '@/i18n'
import { canDecodeMusic, decodeMusic, getSoundEngine, MAX_MUSIC_BYTES } from '@/services/sound'
import { useEventStore } from '@/store/eventStore'
import { useFileAction } from './useFileAction'

const PREVIEW_MS = 12_000

/** Music while the wheel turns: on/off, the operator's own file or the built-in loop, and a preview. */
export function MusicField() {
  const t = useT('settings')
  const { musicOn, soundOn, volume } = useEventStore((s) => s.data.prefs)
  const { musicId, musicName } = useEventStore((s) => s.data.event)
  const input = useRef<HTMLInputElement>(null)
  const { busy, error, run } = useFileAction()
  const active = musicOn && soundOn
  useSpinMusic(active)

  const [wanted, setPlaying] = useState(false)
  const playing = wanted && active
  const stop = useCallback(() => setPlaying(false), [])
  useEffect(() => {
    if (!playing) return
    const engine = getSoundEngine()
    engine.startMusic()
    const timer = setTimeout(stop, PREVIEW_MS)
    return () => {
      clearTimeout(timer)
      engine.stopMusic()
    }
  }, [playing, stop])

  useEffect(() => {
    if (playing) getSoundEngine().setVolume(volume)
  }, [playing, volume])

  const togglePreview = () => {
    const engine = getSoundEngine()
    engine.unlock() // needs the click itself
    engine.setEnabled(true) // the button is only enabled with sound on
    engine.setVolume(volume)
    setPlaying(!playing)
  }

  const upload = (file: File) => {
    stop()
    return run(async () => {
      if (file.size > MAX_MUSIC_BYTES) {
        return t('musicTooLarge', { size: (file.size / 1024 / 1024).toFixed(1), max: MAX_MUSIC_BYTES / 1024 / 1024 })
      }
      if (canDecodeMusic() && !(await decodeMusic(file))) return t('musicUnsupported')
      const r = await useEventStore.getState().setEventMusic(file, file.name)
      if (r.ok) toast.success(t('musicSaved'))
      else if (r.error.code === 'STORAGE_ERROR') return t('musicStorageError', { message: r.error.message })
      // else: ConflictNotice
    })
  }

  const remove = () => {
    stop()
    return run(async () => {
      const r = await useEventStore.getState().setEventMusic(null)
      if (r.ok) toast.success(t('musicRemoved'))
    })
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <Label htmlFor="settings-music" className="mb-0 text-sm text-fg">
            {t('music')}
          </Label>
          <p className="mt-1 text-xs text-muted">{t('musicHint')}</p>
        </div>
        <Switch
          id="settings-music"
          checked={musicOn}
          disabled={!soundOn}
          onCheckedChange={(next) => {
            stop()
            useEventStore.getState().updatePrefs({ musicOn: next })
          }}
        />
      </div>
      <div className="mt-3 rounded-control border border-line bg-canvas p-3">
        <p className="flex min-w-0 items-center gap-2 text-sm text-fg">
          <Music aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="truncate" data-testid="music-name">
            {musicId ? (musicName ?? t('musicOwn')) : t('musicBuiltIn')}
          </span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            icon={playing ? <Square /> : <Play />}
            disabled={!active || busy}
            aria-pressed={playing}
            onClick={togglePreview}
          >
            {playing ? t('musicStop') : t('musicPreview')}
          </Button>
          <Button size="sm" icon={<Upload />} loading={busy} onClick={() => input.current?.click()}>
            {musicId ? t('musicReplace') : t('musicUpload')}
          </Button>
          {musicId && (
            <Button size="sm" variant="ghost" icon={<Trash2 />} disabled={busy} onClick={() => void remove()}>
              {t('musicRemove')}
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-muted">{t('musicFileHint')}</p>
        <input
          ref={input}
          id="settings-music-input"
          aria-label={t('musicUpload')}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.ogg"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void upload(file)
          }}
        />
      </div>
      <FieldError>{error}</FieldError>
    </div>
  )
}
