import { forwardRef, type ComponentPropsWithoutRef, type ComponentRef } from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cn } from '@/utils/cn'

export const Slider = forwardRef<
  ComponentRef<typeof SliderPrimitive.Root>,
  ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(function Slider(
  { className, 'aria-label': label, 'aria-labelledby': labelledBy, ...props },
  ref,
) {
  const thumbs = (props.value ?? props.defaultValue ?? [0]).length
  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn(
        'relative flex h-5 w-full touch-none select-none items-center data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1 grow overflow-hidden rounded-full bg-fg/15">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      {Array.from({ length: thumbs }, (_, i) => (
        <SliderPrimitive.Thumb
          key={i}
          // The thumb has the slider role, so the name belongs here.
          aria-label={label}
          aria-labelledby={labelledBy}
          className={cn(
            'relative block size-4 cursor-grab rounded-full border-2 border-primary bg-surface',
            'shadow-card transition-transform duration-200 ease-out hover:scale-110',
            // 44px touch area around the 16px thumb.
            "pointer-coarse:after:absolute pointer-coarse:after:-inset-4 pointer-coarse:after:content-['']",
          )}
        />
      ))}
    </SliderPrimitive.Root>
  )
})
