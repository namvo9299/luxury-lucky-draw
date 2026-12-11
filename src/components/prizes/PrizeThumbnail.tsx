import { Gift } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface PrizeThumbnailProps {
  /** Image URL; a gold-ring gift placeholder is shown when absent. */
  src?: string
  alt: string
  className?: string
}

/** 72×72 prize image (or placeholder). */
export function PrizeThumbnail({ src, alt, className }: PrizeThumbnailProps) {
  return (
    <div
      className={cn(
        'flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-ink',
        className,
      )}
    >
      {src ? (
        <img src={src} alt={alt} className="size-full object-cover" />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex size-11 items-center justify-center rounded-full border border-gold/50 text-gold"
        >
          <Gift aria-hidden className="size-5 stroke-[1.25]" />
        </div>
      )}
    </div>
  )
}
