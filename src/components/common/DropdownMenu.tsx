import { forwardRef, type ComponentPropsWithoutRef, type ComponentRef } from 'react'
import * as MenuPrimitive from '@radix-ui/react-dropdown-menu'
import { cn } from '@/utils/cn'

export const DropdownMenu = MenuPrimitive.Root
export const DropdownMenuTrigger = MenuPrimitive.Trigger

export const DropdownMenuContent = forwardRef<
  ComponentRef<typeof MenuPrimitive.Content>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Content>
>(function DropdownMenuContent({ className, sideOffset = 4, align = 'end', ...props }, ref) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        align={align}
        className={cn(
          'z-50 min-w-44 overflow-hidden rounded-sm border border-line bg-panel-2 p-1 shadow-xl shadow-black/60',
          className,
        )}
        {...props}
      />
    </MenuPrimitive.Portal>
  )
})

export interface DropdownMenuItemProps extends ComponentPropsWithoutRef<typeof MenuPrimitive.Item> {
  tone?: 'default' | 'danger'
}

export const DropdownMenuItem = forwardRef<ComponentRef<typeof MenuPrimitive.Item>, DropdownMenuItemProps>(
  function DropdownMenuItem({ className, tone = 'default', ...props }, ref) {
    return (
      <MenuPrimitive.Item
        ref={ref}
        className={cn(
          'flex h-9 cursor-pointer select-none items-center gap-2 rounded-sm px-2.5 text-sm outline-none [&_svg]:size-4',
          'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40',
          tone === 'danger'
            ? 'text-danger data-[highlighted]:bg-danger/10'
            : 'text-fg data-[highlighted]:bg-gold/10 data-[highlighted]:text-champagne',
          className,
        )}
        {...props}
      />
    )
  },
)

export const DropdownMenuSeparator = forwardRef<
  ComponentRef<typeof MenuPrimitive.Separator>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Separator>
>(function DropdownMenuSeparator({ className, ...props }, ref) {
  return <MenuPrimitive.Separator ref={ref} className={cn('my-1 h-px bg-line', className)} {...props} />
})

export const DropdownMenuLabel = forwardRef<
  ComponentRef<typeof MenuPrimitive.Label>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Label>
>(function DropdownMenuLabel({ className, ...props }, ref) {
  return (
    <MenuPrimitive.Label
      ref={ref}
      className={cn('px-2.5 py-1.5 text-[11px] uppercase tracking-[0.2em] text-muted', className)}
      {...props}
    />
  )
})
