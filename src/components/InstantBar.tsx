import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  Clock,
  Copy,
  Flame,
  Forward,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { BrandMark } from './BrandMark'
import { Button } from './ui/button'
import { Input } from './ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select'
import { Switch } from './ui/switch'
import { api } from '@/lib/api'
import { EXPIRY_PRESETS, formatTimeRemaining, type ExpiryPresetId } from '@/lib/constants'
import type { AliasRecord, DomainRecord, UserRecord } from '@/lib/types'
import { cn } from '@/lib/utils'

interface InstantBarProps {
  user: UserRecord
  domains: DomainRecord[]
  activeAlias: AliasRecord | null
  now: number
  onCreated: (alias: AliasRecord) => void
  onOpenAdvancedNew: () => void
  onOpenForwarding: () => void
  onOpenAdmin: () => void
}

export function InstantBar({
  user,
  domains,
  activeAlias,
  now,
  onCreated,
  onOpenAdvancedNew,
  onOpenForwarding,
  onOpenAdmin,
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

  const toggleForwardMutation = useMutation({
    mutationFn: (enabled: boolean) => {
      if (!activeAlias) throw new Error('No active alias selected')
      return api.updateAlias(activeAlias.id, { forward_enabled: enabled })
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      toast.success(
        data.alias.forward_enabled
          ? `Forwarding enabled to ${user.forwarding_email}`
          : 'Switched to UI inbox only',
      )
    },
    onError: (err: Error) => {
      toast.error(err.message)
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

  return (
    <header className="shrink-0 border-b border-border bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand + Active Instant Address */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 pr-1">
            <BrandMark size="sm" />
            <span className="font-display text-sm font-semibold tracking-tight text-ink">
              BurnerMail
            </span>
          </div>

          {activeAlias ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-1.5 max-w-xl">
              <Flame className="h-3.5 w-3.5 shrink-0 text-ember" />
              <span
                className="min-w-0 flex-1 truncate font-mono text-sm font-medium text-ink select-all"
                title={activeAlias.address}
              >
                {activeAlias.address}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary border border-border/70">
                <Clock className="h-3 w-3 text-ink-muted" />
                {formatTimeRemaining(activeAlias.expires_at, now)}
              </span>
              <Button
                size="sm"
                variant="default"
                onClick={handleCopy}
                className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          ) : (
            <div className="text-xs text-ink-muted">
              No active burner address yet. Generate one in one click.
            </div>
          )}
        </div>

        {/* Right: Quick 1-click controls (no buried menus) */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Inline domain picker */}
          {activeDomains.length > 0 && (
            <Select value={resolvedDomainId} onValueChange={setDomainId}>
              <SelectTrigger className="h-8 w-[152px] text-xs font-mono">
                <SelectValue placeholder="Domain" />
              </SelectTrigger>
              <SelectContent>
                {activeDomains.map((d) => (
                  <SelectItem key={d.id} value={d.id} className="font-mono text-xs">
                    @{d.domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Inline expiry picker */}
          <Select value={expiry} onValueChange={(v) => setExpiry(v as ExpiryPresetId)}>
            <SelectTrigger className="h-8 w-[84px] text-xs font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPIRY_PRESETS.map((p) => (
                <SelectItem key={p.id} value={p.id} className="font-mono text-xs">
                  {p.shortLabel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Admin-only optional inline custom prefix */}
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
              className="hidden xl:block h-8 w-[132px] font-mono text-xs"
            />
          )}

          {/* 1-click instant generate */}
          <Button
            size="sm"
            variant="secondary"
            disabled={!resolvedDomainId || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="h-8 gap-1.5 text-xs font-medium"
          >
            {createMutation.isPending ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-ember" />
            )}
            New address
          </Button>

          {/* Inline Forwarding toggle / settings trigger */}
          {activeAlias && (
            <div className="hidden md:flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 h-8">
              <Forward
                className={cn(
                  'h-3.5 w-3.5',
                  activeAlias.forward_enabled ? 'text-ember' : 'text-ink-muted',
                )}
              />
              <button
                type="button"
                onClick={onOpenForwarding}
                className="text-xs text-ink-secondary hover:text-ink transition-colors"
                title={
                  isVerified
                    ? `Forwarding destination: ${user.forwarding_email}`
                    : 'Click to verify your forwarding Gmail via Cloudflare'
                }
              >
                {isVerified ? 'Forward' : 'Verify forward'}
              </button>
              <Switch
                checked={Boolean(activeAlias.forward_enabled)}
                disabled={toggleForwardMutation.isPending}
                onCheckedChange={(checked) => {
                  if (checked && !isVerified) {
                    onOpenForwarding()
                    return
                  }
                  toggleForwardMutation.mutate(checked)
                }}
                aria-label="Toggle email forwarding"
              />
            </div>
          )}

          {/* Advanced options button (label, etc.) */}
          <Button
            size="sm"
            variant="ghost"
            onClick={onOpenAdvancedNew}
            className="h-8 px-2 text-xs text-ink-secondary"
            title="More alias options"
            aria-label="More alias options"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </Button>

          {/* Direct Admin button (not buried in avatar menu) */}
          {isAdmin && (
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenAdmin}
              className="h-8 gap-1.5 text-xs"
            >
              <Shield className="h-3.5 w-3.5 text-ember" />
              Admin
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
