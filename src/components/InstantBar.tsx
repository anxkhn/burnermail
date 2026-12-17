import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  ChevronDown,
  Clock,
  Copy,
  Flame,
  Forward,
  LogOut,
  MailCheck,
  Plus,
  Shield,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { formatTimeRemaining, type ExpiryPresetId } from '@/lib/constants'
import { getInitials } from '@/lib/format'
import type { AliasRecord, UserRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
import { BrandMark } from './BrandMark'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { Switch } from './ui/switch'

interface InstantBarProps {
  user: UserRecord
  activeAlias: AliasRecord | null
  now: number
  onOpenNewBurner: () => void
  onOpenChangelog: () => void
  onOpenForwarding: () => void
  onOpenAdmin: () => void
  onSignOut: () => void
}

const ADDITIVE_EXTEND_OPTIONS: ReadonlyArray<{
  id: ExpiryPresetId
  label: string
}> = [
  { id: '10m', label: '+10 minutes' },
  { id: '1h', label: '+1 hour' },
  { id: '24h', label: '+1 day' },
  { id: '7d', label: '+7 days' },
]

export function InstantBar({
  user,
  activeAlias,
  now,
  onOpenNewBurner,
  onOpenChangelog,
  onOpenForwarding,
  onOpenAdmin,
  onSignOut,
}: InstantBarProps) {
  const queryClient = useQueryClient()
  const isAdmin = user.role === 'admin'
  const isVerified = Boolean(user.forwarding_verified)
  const [copied, setCopied] = useState(false)

  const updateAliasMutation = useMutation({
    mutationFn: (payload: { forward_enabled?: boolean; extend_preset?: ExpiryPresetId }) => {
      if (!activeAlias) throw new Error('No active alias selected')
      return api.updateAlias(activeAlias.id, payload)
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      if (variables.extend_preset) {
        const option = ADDITIVE_EXTEND_OPTIONS.find((o) => o.id === variables.extend_preset)
        toast.success(`Extended lifetime by ${option?.label ?? variables.extend_preset}`)
      } else if (typeof variables.forward_enabled === 'boolean') {
        toast.success(
          data.alias.forward_enabled
            ? `Forwarding enabled to ${user.forwarding_email}`
            : 'Switched to UI inbox only',
        )
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not update alias')
    },
  })

  const handleCopy = async () => {
    if (!activeAlias) return
    try {
      await navigator.clipboard.writeText(activeAlias.address)
      setCopied(true)
      toast.success('Copied burner address')
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error('Unable to copy to clipboard')
    }
  }

  const remainingMs = activeAlias ? activeAlias.expires_at - now : 0
  const isExpiringSoon = activeAlias ? remainingMs > 0 && remainingMs < 5 * 60 * 1000 : false
  const isExpired = activeAlias ? remainingMs <= 0 : false

  return (
    <header className="shrink-0 border-b border-border bg-surface px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand */}
        <div className="flex shrink-0 items-center">
          <BrandMark size="md" />
        </div>

        {/* Center: Selected Active Burner Controls */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2">
          {activeAlias ? (
            <>
              <div className="flex h-10 min-w-0 max-w-md flex-1 items-center gap-2 rounded-lg border border-border bg-canvas px-3">
                <Flame className="h-4 w-4 shrink-0 text-ember" />
                <span
                  className="min-w-0 flex-1 truncate font-mono text-[15px] font-medium text-ink select-all"
                  title={activeAlias.address}
                >
                  {activeAlias.address}
                </span>
              </div>

              <Button
                size="default"
                variant="outline"
                onClick={handleCopy}
                className="h-10 shrink-0 gap-1.5 px-3.5 text-sm font-medium"
              >
                {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={updateAliasMutation.isPending}
                    aria-label="Extend burner lifetime"
                    className={cn(
                      'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 font-mono text-sm font-medium tabular-nums transition-colors cursor-pointer',
                      isExpired
                        ? 'border-danger-border bg-danger-soft text-danger'
                        : isExpiringSoon
                          ? 'border-warning-border bg-warning-soft text-warning'
                          : 'border-border bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink',
                    )}
                  >
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>{formatTimeRemaining(activeAlias.expires_at, now)}</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-48">
                  <DropdownMenuLabel>Extend lifetime</DropdownMenuLabel>
                  {ADDITIVE_EXTEND_OPTIONS.map((option) => (
                    <DropdownMenuItem
                      key={option.id}
                      onSelect={() => updateAliasMutation.mutate({ extend_preset: option.id })}
                    >
                      <Clock className="h-3.5 w-3.5 text-ink-muted" />
                      <span className="font-mono text-sm font-medium text-ink">{option.label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {isVerified ? (
                <div
                  className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-border bg-canvas px-3"
                  title={`Forwarding destination: ${user.forwarding_email}`}
                >
                  <Forward
                    className={cn(
                      'h-4 w-4 shrink-0',
                      activeAlias.forward_enabled ? 'text-ember' : 'text-ink-muted',
                    )}
                  />
                  <button
                    type="button"
                    onClick={onOpenForwarding}
                    className="text-sm font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                  >
                    Forward
                  </button>
                  <Switch
                    checked={Boolean(activeAlias.forward_enabled)}
                    disabled={updateAliasMutation.isPending}
                    onCheckedChange={(checked) => {
                      updateAliasMutation.mutate({ forward_enabled: checked })
                    }}
                    aria-label="Toggle email forwarding"
                  />
                </div>
              ) : (
                <Button
                  size="default"
                  variant="outline"
                  onClick={onOpenForwarding}
                  className="h-10 shrink-0 gap-1.5 px-3 text-sm font-medium text-ink-secondary hover:text-ink"
                >
                  <Forward className="h-4 w-4 text-ember" />
                  Setup +burner
                </Button>
              )}
            </>
          ) : (
            <div className="text-sm text-ink-secondary">
              No active burner address yet. Create one to start receiving mail.
            </div>
          )}
        </div>

        {/* Right: Primary New Burner CTA + Utility Controls + Account */}
        <div className="flex shrink-0 items-center gap-2">
          <Button
            size="default"
            variant="default"
            onClick={onOpenNewBurner}
            className="h-10 gap-1.5 px-3.5 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            New Burner
          </Button>

          <Button
            size="default"
            variant="outline"
            onClick={onOpenChangelog}
            aria-label="What's New"
            className="h-10 gap-1.5 px-3 text-sm"
          >
            <Sparkles className="h-4 w-4 text-ember" />
            <span className="hidden xl:inline">What's New</span>
          </Button>

          {isAdmin && (
            <Button
              size="default"
              variant="outline"
              onClick={onOpenAdmin}
              className="h-10 gap-1.5 px-3 text-sm"
            >
              <Shield className="h-4 w-4 text-ember" />
              Admin
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 cursor-pointer"
              >
                <Avatar className="h-9 w-9">
                  {user.avatar_url && (
                    <AvatarImage src={user.avatar_url} alt={user.name || user.email} />
                  )}
                  <AvatarFallback>{getInitials(user.name, user.email)}</AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col gap-0.5">
                  {user.name && (
                    <span className="text-sm font-semibold text-ink truncate">{user.name}</span>
                  )}
                  <span className="font-mono text-[13px] text-ink-secondary truncate">
                    {user.email}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onOpenForwarding}>
                <MailCheck className="h-4 w-4 text-ink-secondary" />
                <span>Forwarding settings</span>
                {isVerified && (
                  <span
                    className="ml-auto h-2 w-2 rounded-full bg-success"
                    aria-label="Verified"
                  />
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onOpenChangelog}>
                <Sparkles className="h-4 w-4 text-ink-secondary" />
                <span>What's New</span>
              </DropdownMenuItem>
              {isAdmin && (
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
      </div>
    </header>
  )
}
