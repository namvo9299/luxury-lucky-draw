import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** Custom radius and shadow tokens from src/index.css (custom colors need no registration). */
const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ['control', 'card'], shadow: ['card'] } },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
