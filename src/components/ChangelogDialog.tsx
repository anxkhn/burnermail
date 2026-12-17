import { Sparkles } from 'lucide-react'
import { PRODUCT_CHANGELOG } from '@/lib/changelog'
import { cn } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'

interface ChangelogDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ChangelogDialog({ open, onOpenChange }: ChangelogDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-4 w-4 text-ember" />
            What's New
          </DialogTitle>
          <DialogDescription>
            Recent product improvements and updates to BurnerMail.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {PRODUCT_CHANGELOG.map((release, index) => {
            const isLatest = index === 0
            return (
              <section
                key={release.version}
                className={cn(
                  'rounded-xl border p-4',
                  isLatest
                    ? 'border-ember-border bg-ember-soft/40'
                    : 'border-border bg-canvas/60',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[13px] font-semibold',
                        isLatest
                          ? 'bg-ember text-white'
                          : 'border border-border bg-surface text-ink-secondary',
                      )}
                    >
                      {release.version}
                    </span>
                    <h3 className="text-[15px] font-semibold text-ink">{release.title}</h3>
                  </div>
                  <span className="font-mono text-[13px] text-ink-muted">{release.date}</span>
                </div>

                <ul className="mt-3 space-y-2.5">
                  {release.highlights.map((item) => (
                    <li
                      key={item.feature}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
                    >
                      <span
                        className={cn(
                          'mt-2 h-1.5 w-1.5 shrink-0 rounded-full',
                          isLatest ? 'bg-ember' : 'bg-ink-muted',
                        )}
                      />
                      <span>
                        <span className="font-semibold text-ink">{item.feature}.</span>{' '}
                        {item.summary}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
