import { forwardRef, type ComponentPropsWithoutRef, type ComponentRef } from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cn } from '@/utils/cn'

export const Slider = forwardRef<
  ComponentRef<typeof SliderPrimitive.Root>,
  ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(function Slider({ className, ...props }, ref) {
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
      <SliderPrimitive.Track className="relative h-px grow overflow-hidden bg-white/15">
        <SliderPrimitive.Range className="absolute h-full bg-gold" />
      </SliderPrimitive.Track>
      {Array.from({ length: thumbs }, (_, i) => (
        <SliderPrimitive.Thumb
          key={i}
          className={cn(
            'block size-3.5 cursor-grab rounded-full border border-gold bg-champagne',
            'shadow-[0_0_12px_rgb(212_175_55/0.35)] transition-transform duration-200 ease-out hover:scale-110',
            'focus-visible:outline-1 focus-visible:outline-champagne',
          )}
        />
      ))}
    </SliderPrimitive.Root>
  )
})
