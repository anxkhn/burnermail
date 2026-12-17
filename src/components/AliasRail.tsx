import {
  Check,
  Clock,
  Copy,
  Flame,
  Forward,
  LogOut,
  MailCheck,
  Plus,
  Shield,
} from 'lucide-react'
import { useState } from 'react'
import { formatTimeRemaining } from '@/lib/constants'
import { copyToClipboard, getInitials } from '@/lib/format'
import type { AliasRecord, UserRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
import { BrandMark } from './BrandMark'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { ScrollArea } from './ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

interface AliasRailProps {
  user: UserRecord
  aliases: AliasRecord[]
  isLoading: boolean
  selectedAliasId: string | null
  now: number
  onSelectAlias: (aliasId: string) => void
  onOpenNewBurner: () => void
  onOpenForwarding: () => void
  onOpenAdmin: () => void
  onSignOut: () => void
}

export function AliasRail({
  user,
  aliases,
  isLoading,
  selectedAliasId,
  now,
  onSelectAlias,
  onOpenNewBurner,
  onOpenForwarding,
  onOpenAdmin,
  onSignOut,
}: AliasRailProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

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
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <BrandMark size="md" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 cursor-pointer"
            >
              <Avatar className="h-8 w-8">
                {user.avatar_url && <AvatarImage src={user.avatar_url} alt={user.name || user.email} />}
                <AvatarFallback>{getInitials(user.name, user.email)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-0.5">
                {user.name && <span className="text-xs font-semibold text-ink truncate">{user.name}</span>}
                <span className="font-mono text-[11px] text-ink-muted truncate">{user.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onOpenForwarding}>
              <MailCheck className="h-4 w-4 text-ink-secondary" />
              <span>Forwarding settings</span>
              {Boolean(user.forwarding_verified) && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-success" aria-label="Verified" />
              )}
            </DropdownMenuItem>
            {user.role === 'admin' && (
              <DropdownMenuItem onSelect={onOpenAdmin}>
                <Shield className="h-4 w-4 text-ink-secondary" />
                <span>Admin panel</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onSignOut} className="text-danger focus:text-danger">
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="px-3 py-3 border-b border-border">
        <Button onClick={onOpenNewBurner} className="w-full justify-center">
          <Plus className="h-4 w-4" />
          New Burner
        </Button>
      </div>

      <div className="flex items-center justify-between px-4 pt-3 pb-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Active Burners
        </span>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {aliases.length}
        </span>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1 px-2.5 pb-4">
          {isLoading ? (
            <div className="space-y-2 px-1.5 py-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[74px] animate-pulse rounded-lg border border-border bg-surface/60"
                />
              ))}
            </div>
          ) : aliases.length === 0 ? (
            <div className="mx-1.5 mt-4 rounded-xl border border-dashed border-border-strong bg-surface/50 px-4 py-7 text-center">
              <Flame className="mx-auto h-5 w-5 text-ember" />
              <p className="mt-2.5 text-sm font-medium text-ink">No active burners</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Spin up a disposable address to receive verification codes or sign-up mail.
              </p>
              <Button size="sm" variant="outline" onClick={onOpenNewBurner} className="mt-3.5">
                <Plus className="h-3.5 w-3.5" />
                Create first burner
              </Button>
            </div>
          ) : (
            aliases.map((alias) => {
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
                    'group relative flex flex-col gap-1.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'border-border-strong bg-surface shadow-xs'
                      : 'border-transparent bg-transparent hover:bg-surface-hover/70',
                  )}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'truncate font-mono text-xs font-medium',
                            isSelected ? 'text-ink' : 'text-ink/90',
                          )}
                          title={alias.address}
                        >
                          {alias.local_part}
                        </span>
                        {unread > 0 && (
                          <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-ember px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, alias)}
                          aria-label={`Copy ${alias.address}`}
                          className={cn(
                            'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer',
                            isCopied && 'text-success',
                          )}
                        >
                          {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>Copy address</TooltipContent>
                    </Tooltip>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 bg-canvas">
                      @{alias.domain}
                    </Badge>
                    {alias.label && (
                      <span className="truncate text-[11px] text-ink-secondary max-w-[130px]">
                        {alias.label}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 font-mono tabular-nums',
                        isExpired
                          ? 'text-danger'
                          : isExpiringSoon
                            ? 'text-warning font-medium'
                            : 'text-ink-muted',
                      )}
                    >
                      <Clock className="h-3 w-3 shrink-0" />
                      {formatTimeRemaining(alias.expires_at, now)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {alias.forward_enabled === 1 && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] font-medium text-success">
                              <Forward className="h-2.5 w-2.5" />
                              Fwd
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>Forwarding active</TooltipContent>
                        </Tooltip>
                      )}
                      {alias.message_count > 0 && (
                        <span className="font-mono text-[10px] text-ink-muted tabular-nums">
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
