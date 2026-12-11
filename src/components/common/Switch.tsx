import { forwardRef, type ComponentPropsWithoutRef, type ComponentRef } from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import { cn } from '@/utils/cn'

export const Switch = forwardRef<
  ComponentRef<typeof SwitchPrimitive.Root>,
  ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(function Switch({ className, ...props }, ref) {
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-line bg-white/10',
        'transition-colors duration-200 ease-out data-[state=checked]:border-gold data-[state=checked]:bg-gold',
        'disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'block size-3.5 translate-x-0.5 rounded-full bg-muted shadow transition-transform duration-200 ease-out',
          'data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-ink',
        )}
      />
    </SwitchPrimitive.Root>
  )
})
