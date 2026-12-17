import { cn } from '@/lib/utils'

interface BrandMarkProps {
  className?: string
  showWordmark?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function BrandMark({ className, showWordmark = true, size = 'md' }: BrandMarkProps) {
  const boxSize = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7'
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-[15px]'

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-lg bg-ember text-white shrink-0',
          boxSize,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-[60%] w-[60%]">
          <path
            d="M12.4 2.5C12.4 2.5 17.6 6.4 17.6 11.7C17.6 15.1 15.1 18.2 12 18.2C8.9 18.2 6.4 15.7 6.4 12.6C6.4 10.6 7.5 8.8 8.9 7.6C8.9 9.1 9.8 10.1 10.8 10.1C11.9 10.1 12.6 9.1 12.6 7.5C12.6 5.6 12.4 2.5 12.4 2.5Z"
            fill="currentColor"
          />
          <rect x="5" y="19.5" width="14" height="2" rx="1" fill="currentColor" fillOpacity="0.85" />
        </svg>
      </span>
      {showWordmark && (
        <span className={cn('font-semibold tracking-[-0.025em] text-ink', textSize)}>
          BurnerMail
        </span>
      )}
    </div>
  )
}
