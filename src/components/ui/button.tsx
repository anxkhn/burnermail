import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] cursor-pointer disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-ember text-white hover:bg-ember-hover shadow-xs',
        dark: 'bg-ink text-white hover:bg-ink/90 shadow-xs',
        secondary: 'bg-surface-subtle text-ink hover:bg-surface-hover border border-border',
        outline: 'border border-border bg-surface text-ink hover:bg-surface-subtle',
        ghost: 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
        destructive:
          'bg-danger-soft text-danger border border-danger-border hover:bg-danger hover:text-white',
        link: 'text-ember underline-offset-4 hover:underline p-0 h-auto active:scale-100',
      },
      size: {
        default: 'h-9 px-3.5 py-2 text-sm',
        sm: 'h-9 px-3 text-sm',
        lg: 'h-10 px-4 text-sm',
        icon: 'h-9 w-9',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    )
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
