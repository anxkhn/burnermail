import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Flame,
  Forward,
  Inbox,
  KeyRound,
  Paperclip,
  RefreshCw,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { EXPIRY_PRESETS, formatTimeRemaining, type ExpiryPresetId } from '@/lib/constants'
import { copyToClipboard, formatRelativeTime } from '@/lib/format'
import type { AliasRecord, MessageSummary, UserRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { ScrollArea } from './ui/scroll-area'
import { Switch } from './ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

interface MessageListPaneProps {
  user: UserRecord
  alias: AliasRecord | null
  selectedMessageId: string | null
  now: number
  onSelectMessage: (messageId: string) => void
  onAliasBurned: (aliasId: string) => void
  onOpenForwarding: () => void
  onMobileBack: () => void
}

export function MessageListPane({
  user,
  alias,
  selectedMessageId,
  now,
  onSelectMessage,
  onAliasBurned,
  onOpenForwarding,
  onMobileBack,
}: MessageListPaneProps) {
  const queryClient = useQueryClient()
  const [copiedAddr, setCopiedAddr] = useState(false)
  const [burnConfirmOpen, setBurnConfirmOpen] = useState(false)

  const messagesQuery = useQuery({
    queryKey: ['messages', alias?.id],
    queryFn: () => api.listMessages(alias!.id),
    enabled: Boolean(alias?.id),
    refetchInterval: 5000,
  })

  const updateAliasMutation = useMutation({
    mutationFn: (payload: { forward_enabled?: boolean; extend_preset?: ExpiryPresetId }) =>
      api.updateAlias(alias!.id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      if (variables.extend_preset) {
        toast.success(`Extended expiry to ${variables.extend_preset}`)
      } else if (typeof variables.forward_enabled === 'boolean') {
        toast.success(variables.forward_enabled ? 'Forwarding enabled' : 'Forwarding paused')
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not update alias')
    },
  })

  const burnMutation = useMutation({
    mutationFn: () => api.burnAlias(alias!.id),
    onSuccess: () => {
      const burnedId = alias!.id
      setBurnConfirmOpen(false)
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      queryClient.removeQueries({ queryKey: ['messages', burnedId] })
      onAliasBurned(burnedId)
      toast.success('Burner address destroyed')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not burn alias')
    },
  })

  if (!alias) {
    return (
      <section className="flex h-full flex-col items-center justify-center border-r border-border bg-surface px-6 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-canvas text-ink-muted">
          <Inbox className="h-5 w-5" />
        </div>
        <h2 className="mt-3.5 text-sm font-semibold text-ink">Select a burner address</h2>
        <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-ink-secondary">
          Pick an active burner on the left or create a new one to inspect incoming messages.
        </p>
      </section>
    )
  }

  const messages = messagesQuery.data?.messages ?? []
  const remainingMs = alias.expires_at - now
  const isExpiringSoon = remainingMs > 0 && remainingMs < 5 * 60 * 1000
  const isExpired = remainingMs <= 0
  const isForwardingVerified = Boolean(user.forwarding_verified)

  const handleCopyAddress = async () => {
    const ok = await copyToClipboard(alias.address, `Copied ${alias.address}`)
    if (ok) {
      setCopiedAddr(true)
      window.setTimeout(() => setCopiedAddr(false), 1600)
    }
  }

  const handleToggleForward = (checked: boolean) => {
    if (!isForwardingVerified) {
      toast.info('Verify a forwarding email address first')
      onOpenForwarding()
      return
    }
    updateAliasMutation.mutate({ forward_enabled: checked })
  }

  const handleCopyOtp = (e: React.MouseEvent, msg: MessageSummary) => {
    e.stopPropagation()
    if (msg.otp_code) {
      void copyToClipboard(msg.otp_code, `Copied code ${msg.otp_code}`)
    }
  }

  return (
    <section className="flex h-full w-full flex-col border-r border-border bg-surface">
      <header className="border-b border-border bg-surface px-4 py-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onMobileBack}
            className="md:hidden shrink-0"
            aria-label="Back to burners"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h2
                className="truncate font-mono text-[13px] font-semibold text-ink"
                title={alias.address}
              >
                {alias.address}
              </h2>
            </div>
            {alias.label && (
              <p className="truncate text-xs text-ink-secondary">{alias.label}</p>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyAddress}
            className="shrink-0 h-8 px-2.5"
          >
            {copiedAddr ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  disabled={updateAliasMutation.isPending}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer',
                    isExpired
                      ? 'border-danger-border bg-danger-soft text-danger'
                      : isExpiringSoon
                        ? 'border-warning-border bg-warning-soft text-warning'
                        : 'border-border bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink',
                  )}
                >
                  <Clock className="h-3 w-3" />
                  <span>{formatTimeRemaining(alias.expires_at, now)}</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-40">
                <DropdownMenuLabel>Extend lifetime</DropdownMenuLabel>
                {EXPIRY_PRESETS.map((preset) => (
                  <DropdownMenuItem
                    key={preset.id}
                    onSelect={() => updateAliasMutation.mutate({ extend_preset: preset.id })}
                  >
                    <span className="font-mono text-xs font-medium w-9">{preset.shortLabel}</span>
                    <span className="text-xs text-ink-secondary">{preset.label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-canvas px-2">
                  <Forward className="h-3 w-3 text-ink-secondary" />
                  <span className="text-[11px] font-medium text-ink-secondary">Forward</span>
                  <Switch
                    checked={alias.forward_enabled === 1}
                    onCheckedChange={handleToggleForward}
                    disabled={updateAliasMutation.isPending}
                    aria-label="Toggle forwarding for this alias"
                    className="scale-[0.82] origin-right"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {isForwardingVerified
                  ? `Forward copies to ${user.forwarding_email}`
                  : 'Click to set up and verify forwarding'}
              </TooltipContent>
            </Tooltip>
          </div>

          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => messagesQuery.refetch()}
                  disabled={messagesQuery.isFetching}
                  aria-label="Refresh inbox"
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', messagesQuery.isFetching && 'animate-spin')}
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh (auto-checks every 5s)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setBurnConfirmOpen(true)}
                  className="h-7 px-2 text-xs text-danger hover:bg-danger-soft hover:text-danger"
                >
                  <Flame className="h-3.5 w-3.5" />
                  Burn
                </Button>
              </TooltipTrigger>
              <TooltipContent>Destroy alias and delete all messages</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </header>

      <ScrollArea className="flex-1">
        {messagesQuery.isLoading ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-lg border border-border bg-canvas/70"
              />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Inbox className="h-4 w-4" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink">Waiting for mail</p>
            <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-ink-secondary">
              Send a message or sign up with{' '}
              <span className="font-mono text-ink">{alias.address}</span>. Inbox refreshes every 5 seconds.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {messages.map((msg) => {
              const isSelected = msg.id === selectedMessageId
              const isUnread = msg.is_read === 0
              const senderLabel = msg.from_name || msg.from_address

              return (
                <div
                  key={msg.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectMessage(msg.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelectMessage(msg.id)
                    }
                  }}
                  className={cn(
                    'flex flex-col gap-1 px-4 py-3 text-left transition-colors cursor-pointer',
                    isSelected ? 'bg-ember-soft/60' : 'hover:bg-canvas/80',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isUnread && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-ember"
                          aria-label="Unread"
                        />
                      )}
                      <span
                        className={cn(
                          'truncate text-xs',
                          isUnread ? 'font-semibold text-ink' : 'font-medium text-ink-secondary',
                        )}
                      >
                        {senderLabel}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-ink-muted tabular-nums">
                      {formatRelativeTime(msg.received_at, now)}
                    </span>
                  </div>

                  <div
                    className={cn(
                      'truncate text-[13px]',
                      isUnread ? 'font-semibold text-ink' : 'font-medium text-ink/90',
                    )}
                  >
                    {msg.subject || '(No subject)'}
                  </div>

                  {msg.snippet && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                      {msg.snippet}
                    </p>
                  )}

                  {(msg.otp_code || msg.has_attachments === 1 || msg.forwarded === 1) && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {msg.otp_code && (
                        <button
                          type="button"
                          onClick={(e) => handleCopyOtp(e, msg)}
                          className="inline-flex items-center gap-1 rounded-md border border-ember-border bg-ember-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-ember-ink hover:bg-ember hover:text-white transition-colors cursor-pointer"
                          title="Copy verification code"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>{msg.otp_code}</span>
                        </button>
                      )}
                      {msg.has_attachments === 1 && (
                        <Badge variant="default" className="gap-1 text-[10px]">
                          <Paperclip className="h-2.5 w-2.5" />
                          Attachment
                        </Badge>
                      )}
                      {msg.forwarded === 1 && (
                        <Badge variant="success" className="gap-1 text-[10px]">
                          <Forward className="h-2.5 w-2.5" />
                          Forwarded
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </ScrollArea>

      <Dialog open={burnConfirmOpen} onOpenChange={setBurnConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-danger" />
              Burn this address?
            </DialogTitle>
            <DialogDescription>
              <span className="font-mono text-xs text-ink">{alias.address}</span> and all of its
              stored messages and attachments will be permanently deleted. Future mail to this
              address will no longer be delivered here.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBurnConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => burnMutation.mutate()}
              disabled={burnMutation.isPending}
            >
              {burnMutation.isPending ? 'Burning...' : 'Burn permanently'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
