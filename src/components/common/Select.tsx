import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  options: readonly SelectOption[]
  placeholder?: string
  disabled?: boolean
  id?: string
  name?: string
  className?: string
  'aria-label'?: string
}

export function Select({ options, placeholder, className, id, 'aria-label': ariaLabel, ...rootProps }: SelectProps) {
  return (
    <SelectPrimitive.Root {...rootProps}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          'inline-flex h-10 pointer-coarse:h-11 w-full items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 text-base text-fg sm:text-sm pointer-coarse:text-base [&>span:first-child]:truncate',
          'transition-colors duration-200 ease-out hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none',
          'data-[placeholder]:text-muted disabled:cursor-not-allowed disabled:opacity-40',
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown aria-hidden className="size-4 text-muted" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] overflow-hidden rounded-card border border-line bg-surface shadow-xl shadow-fg/15"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((opt) => (
              <SelectPrimitive.Item
                key={opt.value}
                value={opt.value}
                disabled={opt.disabled}
                className={cn(
                  'relative flex min-h-9 cursor-pointer select-none items-center rounded-control py-1.5 pr-3 pl-8 pointer-coarse:min-h-11 text-sm text-fg outline-none',
                  'data-[highlighted]:bg-surface-2 data-[highlighted]:text-primary-strong',
                  'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40',
                )}
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2.5 inline-flex items-center">
                  <Check aria-hidden className="size-3.5 text-primary" />
                </SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
