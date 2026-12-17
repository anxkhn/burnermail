import { Check, Clock, Copy, Flame, Forward, Plus, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatTimeRemaining } from '@/lib/constants'
import { copyToClipboard } from '@/lib/format'
import type { AliasRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { ScrollArea } from './ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

interface AliasRailProps {
  aliases: AliasRecord[]
  isLoading: boolean
  selectedAliasId: string | null
  now: number
  onSelectAlias: (aliasId: string) => void
  onOpenNewBurner: () => void
}

export function AliasRail({
  aliases,
  isLoading,
  selectedAliasId,
  now,
  onSelectAlias,
  onOpenNewBurner,
}: AliasRailProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const filteredAliases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return aliases
    return aliases.filter((alias) => {
      return (
        alias.address.toLowerCase().includes(q) ||
        alias.local_part.toLowerCase().includes(q) ||
        alias.domain.toLowerCase().includes(q) ||
        (alias.label && alias.label.toLowerCase().includes(q))
      )
    })
  }, [aliases, searchQuery])

  const handleCopy = async (e: React.MouseEvent, alias: AliasRecord) => {
    e.stopPropagation()
    const ok = await copyToClipboard(alias.address, `Copied ${alias.address}`)
    if (ok) {
      setCopiedId(alias.id)
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === alias.id ? null : prev))
      }, 1600)
    }
  }

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-canvas">
      <div className="border-b border-border px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">Active Burners</h2>
            <span className="inline-flex items-center justify-center rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[13px] font-medium text-ink-secondary tabular-nums">
              {searchQuery.trim() ? `${filteredAliases.length}/${aliases.length}` : aliases.length}
            </span>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search address, domain, or label..."
            aria-label="Search burners"
            className="h-9 bg-surface pl-9 pr-8 text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear burner search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1.5 p-2.5">
          {isLoading ? (
            <div className="space-y-2 p-1">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[88px] animate-pulse rounded-xl border border-border bg-surface/60"
                />
              ))}
            </div>
          ) : aliases.length === 0 ? (
            <div className="mx-1 mt-4 rounded-xl border border-dashed border-border-strong bg-surface/60 px-4 py-8 text-center">
              <Flame className="mx-auto h-5 w-5 text-ember" />
              <p className="mt-3 text-sm font-semibold text-ink">No active burners</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Create a disposable address to receive verification codes or sign-up mail.
              </p>
              <Button size="default" variant="outline" onClick={onOpenNewBurner} className="mt-4">
                <Plus className="h-4 w-4" />
                Create first burner
              </Button>
            </div>
          ) : filteredAliases.length === 0 ? (
            <div className="mx-1 mt-4 rounded-xl border border-dashed border-border-strong bg-surface/60 px-4 py-8 text-center">
              <Search className="mx-auto h-5 w-5 text-ink-muted" />
              <p className="mt-3 text-sm font-semibold text-ink">No matching burners</p>
              <p className="mt-1 text-sm text-ink-secondary">
                No active address matches "{searchQuery.trim()}".
              </p>
              <Button
                size="default"
                variant="outline"
                onClick={() => setSearchQuery('')}
                className="mt-3"
              >
                Clear search
              </Button>
            </div>
          ) : (
            filteredAliases.map((alias) => {
              const isSelected = alias.id === selectedAliasId
              const remainingMs = alias.expires_at - now
              const isExpiringSoon = remainingMs > 0 && remainingMs < 5 * 60 * 1000
              const isExpired = remainingMs <= 0
              const unread = alias.unread_count ?? 0
              const isCopied = copiedId === alias.id

              return (
                <div
                  key={alias.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectAlias(alias.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelectAlias(alias.id)
                    }
                  }}
                  className={cn(
                    'group relative flex flex-col gap-1.5 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'border-ember/35 bg-surface shadow-xs ring-1 ring-ember/10'
                      : 'border-transparent bg-transparent hover:bg-surface-hover/80',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        className={cn(
                          'truncate font-mono text-sm font-semibold',
                          isSelected ? 'text-ink' : 'text-ink/90',
                        )}
                        title={alias.address}
                      >
                        {alias.local_part}
                      </span>
                      {unread > 0 && (
                        <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-ember px-1.5 font-mono text-[13px] font-semibold text-white tabular-nums">
                          {unread}
                        </span>
                      )}
                    </div>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, alias)}
                          aria-label={`Copy ${alias.address}`}
                          className={cn(
                            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-opacity transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer',
                            isSelected || isCopied
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100',
                            isCopied && 'text-success',
                          )}
                        >
                          {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>Copy address</TooltipContent>
                    </Tooltip>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-mono text-[13px] text-ink-secondary">
                      @{alias.domain}
                    </span>
                    {alias.label && (
                      <span className="truncate rounded-md bg-surface-subtle px-2 py-0.5 text-[13px] font-medium text-ink-secondary max-w-[140px]">
                        {alias.label}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[13px]">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 font-mono tabular-nums',
                        isExpired
                          ? 'text-danger font-medium'
                          : isExpiringSoon
                            ? 'text-warning font-medium'
                            : 'text-ink-muted',
                      )}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {formatTimeRemaining(alias.expires_at, now)}
                    </span>

                    <div className="flex items-center gap-2">
                      {alias.forward_enabled === 1 && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[13px] font-medium text-success">
                              <Forward className="h-3 w-3" />
                              Fwd
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>Forwarding active</TooltipContent>
                        </Tooltip>
                      )}
                      {alias.message_count > 0 && (
                        <span className="font-mono text-[13px] text-ink-muted tabular-nums">
                          {alias.message_count} {alias.message_count === 1 ? 'msg' : 'msgs'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </ScrollArea>
    </aside>
  )
}
