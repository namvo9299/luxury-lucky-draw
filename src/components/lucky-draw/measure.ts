// Box and text measuring shared by the wheel and the texts in its hub.
import { useCallback, useEffect, useState } from 'react'
import type { MeasureText } from './wheelGeometry'

/** Text measuring at font size 1; an estimate where there is no canvas (jsdom). */
export function createMeasure(fontWeight: string, fontFamily: string): MeasureText {
  const ctx = typeof CanvasRenderingContext2D === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return (text) => text.length * 0.56
  ctx.font = `${fontWeight} 100px ${fontFamily}`
  const cache = new Map<string, number>()
  return (text) => {
    let width = cache.get(text)
    if (width === undefined) {
      width = ctx.measureText(text).width / 100
      if (cache.size > 2000) cache.clear()
      cache.set(text, width)
    }
    return width
  }
}

export interface BoxSize {
  width: number
  height: number
}

/** Size of the box in its own CSS px: clientWidth ignores a `zoom` on an ancestor, unlike getBoundingClientRect. */
export function useBoxSize() {
  const [size, setSize] = useState<BoxSize>({ width: 0, height: 0 })
  const attach = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const measure = () => {
      const width = el.clientWidth
      const height = el.clientHeight
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { size, attach }
}

/** Calls back after fonts have loaded: the Vietnamese subsets arrive when their letters first appear. */
function onFontsLoaded(callback: () => void): (() => void) | undefined {
  const fonts = document.fonts as FontFaceSet | undefined
  if (!fonts?.addEventListener) return
  fonts.addEventListener('loadingdone', callback)
  return () => fonts.removeEventListener('loadingdone', callback)
}

/** Counts font loads. */
export function useFontLoads(): number {
  const [loads, setLoads] = useState(0)
  useEffect(() => onFontsLoaded(() => setLoads((n) => n + 1)), [])
  return loads
}

function displayMeasure(): MeasureText {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim()
  return createMeasure('700', family || 'sans-serif')
}

/** Measures the bold display font; a new function after each font load. */
export function useDisplayMeasure(): MeasureText {
  const [measure, setMeasure] = useState(displayMeasure)
  useEffect(() => onFontsLoaded(() => setMeasure(displayMeasure)), [])
  return measure
}
