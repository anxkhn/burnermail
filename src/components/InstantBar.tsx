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
  RefreshCw,
  Shield,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { EXPIRY_PRESETS, formatTimeRemaining, type ExpiryPresetId } from '@/lib/constants'
import { getInitials } from '@/lib/format'
import type { AliasRecord, DomainRecord, UserRecord } from '@/lib/types'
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
import { Input } from './ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select'
import { Switch } from './ui/switch'

interface InstantBarProps {
  user: UserRecord
  domains: DomainRecord[]
  activeAlias: AliasRecord | null
  now: number
  onCreated: (alias: AliasRecord) => void
  onOpenForwarding: () => void
  onOpenAdmin: () => void
  onSignOut: () => void
}

export function InstantBar({
  user,
  domains,
  activeAlias,
  now,
  onCreated,
  onOpenForwarding,
  onOpenAdmin,
  onSignOut,
}: InstantBarProps) {
  const queryClient = useQueryClient()
  const activeDomains = domains.filter((d) => d.enabled === 1 && d.status === 'active')
  const isAdmin = user.role === 'admin'
  const isVerified = Boolean(user.forwarding_verified)

  const [domainId, setDomainId] = useState<string>(() => activeDomains[0]?.id ?? '')
  const [expiry, setExpiry] = useState<ExpiryPresetId>('10m')
  const [customPrefix, setCustomPrefix] = useState('')
  const [copied, setCopied] = useState(false)

  const resolvedDomainId =
    domainId && activeDomains.some((d) => d.id === domainId)
      ? domainId
      : activeDomains[0]?.id ?? ''

  const createMutation = useMutation({
    mutationFn: () =>
      api.createAlias({
        domain_id: resolvedDomainId,
        expiry,
        forward_enabled: false,
        custom_local_part:
          isAdmin && customPrefix.trim() ? customPrefix.trim().toLowerCase() : undefined,
      }),
    onSuccess: async (data) => {
      queryClient.setQueryData<{ aliases: AliasRecord[] }>(['aliases'], (prev) => ({
        aliases: [data.alias, ...(prev?.aliases ?? []).filter((a) => a.id !== data.alias.id)],
      }))
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      setCustomPrefix('')
      onCreated(data.alias)
      try {
        await navigator.clipboard.writeText(data.alias.address)
        toast.success(`Created & copied ${data.alias.address}`)
      } catch {
        toast.success(`Created ${data.alias.address}`)
      }
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const updateAliasMutation = useMutation({
    mutationFn: (payload: { forward_enabled?: boolean; extend_preset?: ExpiryPresetId }) => {
      if (!activeAlias) throw new Error('No active alias selected')
      return api.updateAlias(activeAlias.id, payload)
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      if (variables.extend_preset) {
        toast.success(`Extended expiry to ${variables.extend_preset}`)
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
        {/* Left + Center: Brand + Active Burner Bar */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <BrandMark size="md" className="shrink-0 pr-1" />

          {activeAlias ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 max-w-2xl">
              <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-canvas pl-3 pr-1.5">
                <Flame className="h-4 w-4 shrink-0 text-ember" />
                <span
                  className="min-w-0 flex-1 truncate font-mono text-[15px] font-medium text-ink select-all"
                  title={activeAlias.address}
                >
                  {activeAlias.address}
                </span>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      disabled={updateAliasMutation.isPending}
                      aria-label="Extend burner expiry"
                      className={cn(
                        'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 font-mono text-[13px] font-medium tabular-nums transition-colors cursor-pointer',
                        isExpired
                          ? 'border-danger-border bg-danger-soft text-danger'
                          : isExpiringSoon
                            ? 'border-warning-border bg-warning-soft text-warning'
                            : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink',
                      )}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatTimeRemaining(activeAlias.expires_at, now)}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuLabel>Extend lifetime</DropdownMenuLabel>
                    {EXPIRY_PRESETS.map((preset) => (
                      <DropdownMenuItem
                        key={preset.id}
                        onSelect={() => updateAliasMutation.mutate({ extend_preset: preset.id })}
                      >
                        <span className="font-mono text-sm font-medium w-10">{preset.shortLabel}</span>
                        <span className="text-sm text-ink-secondary">{preset.label}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <Button
                size="default"
                variant="default"
                onClick={handleCopy}
                className="h-9 shrink-0 gap-1.5 px-3.5 text-sm"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          ) : (
            <div className="text-sm text-ink-secondary">
              No active burner address yet. Generate one in one click.
            </div>
          )}
        </div>

        {/* Right: Quick Controls + Account Menu */}
        <div className="flex flex-wrap items-center gap-2">
          {activeDomains.length > 0 && (
            <Select value={resolvedDomainId} onValueChange={setDomainId}>
              <SelectTrigger className="h-9 w-[164px] font-mono text-sm">
                <SelectValue placeholder="Domain" />
              </SelectTrigger>
              <SelectContent>
                {activeDomains.map((d) => (
                  <SelectItem key={d.id} value={d.id} className="font-mono text-sm">
                    @{d.domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={expiry} onValueChange={(v) => setExpiry(v as ExpiryPresetId)}>
            <SelectTrigger className="h-9 w-[88px] font-mono text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPIRY_PRESETS.map((p) => (
                <SelectItem key={p.id} value={p.id} className="font-mono text-sm">
                  {p.shortLabel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isAdmin && (
            <Input
              value={customPrefix}
              onChange={(e) => setCustomPrefix(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.repeat && resolvedDomainId && !createMutation.isPending) {
                  createMutation.mutate()
                }
              }}
              placeholder="custom prefix"
              className="hidden xl:block h-9 w-[144px] font-mono text-sm"
            />
          )}

          <Button
            size="default"
            variant="secondary"
            disabled={!resolvedDomainId || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="h-9 gap-1.5 text-sm font-medium"
          >
            {createMutation.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-ember" />
            )}
            New address
          </Button>

          {activeAlias && (
            <div className="hidden md:flex h-9 items-center gap-2 rounded-lg border border-border bg-canvas px-3">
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
                title={
                  isVerified
                    ? `Forwarding destination: ${user.forwarding_email}`
                    : 'Click to verify your forwarding email via Cloudflare'
                }
              >
                {isVerified ? 'Forward' : 'Verify forward'}
              </button>
              <Switch
                checked={Boolean(activeAlias.forward_enabled)}
                disabled={updateAliasMutation.isPending}
                onCheckedChange={(checked) => {
                  if (checked && !isVerified) {
                    onOpenForwarding()
                    return
                  }
                  updateAliasMutation.mutate({ forward_enabled: checked })
                }}
                aria-label="Toggle email forwarding"
              />
            </div>
          )}

          {isAdmin && (
            <Button
              size="default"
              variant="outline"
              onClick={onOpenAdmin}
              className="h-9 gap-1.5 text-sm"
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
