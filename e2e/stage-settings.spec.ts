import type { Page } from '@playwright/test'
import { drawButton, drawToTheEnd, expect, goTo, loadDemo, selectPrize, stage, test } from './fixtures'

/** A generated photo stand-in, dark and busy: the hardest case for the texts on it. */
async function photo(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 3200
    canvas.height = 1800
    const ctx = canvas.getContext('2d')!
    const sky = ctx.createLinearGradient(0, 0, 0, 1800)
    sky.addColorStop(0, '#0b1b3b')
    sky.addColorStop(1, '#c2410c')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 3200, 1800)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? '#1e293b' : '#334155'
      ctx.fillRect(i * 200, 500 + ((i * 370) % 700), 190, 1300)
    }
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1]!
  })
  return Buffer.from(base64, 'base64')
}

/** One second of a 440 Hz tone. */
function wav(): Buffer {
  const rate = 8000
  const b = Buffer.alloc(44 + rate * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + rate * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(rate * 2, 40)
  for (let i = 0; i < rate; i++) b.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 440) * 8000), 44 + i * 2)
  return b
}

/** Records the length of every repeating (music) source the page starts and when it is told to stop. */
async function watchMusic(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const log: { seconds: number; start: number; stop?: number }[] = []
    Object.assign(window, { musicLog: log })
    const proto = AudioBufferSourceNode.prototype
    const { start, stop } = proto
    proto.start = function (this: AudioBufferSourceNode, ...args: []) {
      if (this.loop) {
        const entry: (typeof log)[number] = { seconds: this.buffer?.duration ?? 0, start: performance.now() }
        log.push(entry)
        this.stop = (...a: []) => {
          entry.stop = performance.now()
          stop.apply(this, a)
        }
      }
      start.apply(this, args)
    }
  })
  await page.reload()
}

const musicLog = (page: Page) =>
  page.evaluate(() => (window as unknown as { musicLog: { seconds: number; start: number; stop?: number }[] }).musicLog)

/** Changes are written a moment later; a reload must not come before that. */
const savedSpinSeconds = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number | undefined>((resolve, reject) => {
        const open = indexedDB.open('luckydraw')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const get = open.result.transaction('kv').objectStore('kv').get('state')
          get.onsuccess = () => {
            open.result.close()
            resolve((get.result as { prefs: { spinSeconds: number } } | undefined)?.prefs.spinSeconds)
          }
        }
      }),
  )

test('own background, own music and the spin time are used by the draw and survive a reload', async ({ page }) => {
  await watchMusic(page)
  await loadDemo(page)
  await goTo(page, 'Settings')

  await page.getByLabel('Stage background').setInputFiles({ name: 'office.jpg', mimeType: 'image/jpeg', buffer: await photo(page) })
  await expect(page.getByRole('img', { name: 'Stage background' })).toBeVisible()
  await page.locator('#settings-music-input').setInputFiles({ name: 'notes.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not music') })
  await expect(page.getByText('This file cannot be played.', { exact: false })).toBeVisible()
  await page.locator('#settings-music-input').setInputFiles({ name: 'song.wav', mimeType: 'audio/wav', buffer: wav() })
  await expect(page.getByTestId('music-name')).toHaveText('song.wav')

  const spin = page.getByRole('slider', { name: 'Spin time' })
  await spin.focus()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('spin-seconds')).toHaveText('2.5 s')
  await expect(page.getByText('Music updated')).toBeVisible()

  await goTo(page, 'Lucky Draw')
  await expect.poll(() => savedSpinSeconds(page)).toBe(2.5)
  await page.reload()
  const image = stage(page).getByTestId('stage-background')
  await expect(image).toBeVisible()
  // Scaled down for storage.
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(2560)

  await expect(drawButton(page)).toBeEnabled()
  await drawToTheEnd(page)
  const [music] = await musicLog(page)
  expect(music?.seconds).toBeCloseTo(1, 1)
  // Plays for the spin only; timers may be a little late on a busy machine.
  expect(music!.stop! - music!.start).toBeGreaterThan(2300)
  expect(music!.stop! - music!.start).toBeLessThan(4500)
})

test('the built-in music plays without any setup, and not when it is switched off', async ({ page }) => {
  await watchMusic(page)
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')
  await expect(drawButton(page)).toBeEnabled()
  await drawToTheEnd(page)
  expect(await musicLog(page)).toHaveLength(1)
  expect((await musicLog(page))[0]!.seconds).toBeGreaterThan(10)

  // The first prize of the demo has a single winner.
  await selectPrize(page, 'Second Prize')
  await page.getByRole('switch', { name: 'Music while spinning' }).click()
  await drawToTheEnd(page)
  expect(await musicLog(page)).toHaveLength(1)
})
