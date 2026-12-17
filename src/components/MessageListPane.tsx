import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Flame,
  Forward,
  Inbox,
  KeyRound,
  Paperclip,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { copyToClipboard, formatRelativeTime } from '@/lib/format'
import type { AliasRecord, MessageSummary } from '@/lib/types'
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
import { Input } from './ui/input'
import { ScrollArea } from './ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

interface MessageListPaneProps {
  alias: AliasRecord | null
  selectedMessageId: string | null
  now: number
  onSelectMessage: (messageId: string) => void
  onAliasBurned: (aliasId: string) => void
  onMobileBack: () => void
}

export function MessageListPane({
  alias,
  selectedMessageId,
  now,
  onSelectMessage,
  onAliasBurned,
  onMobileBack,
}: MessageListPaneProps) {
  const queryClient = useQueryClient()
  const [burnConfirmOpen, setBurnConfirmOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    setSearchQuery('')
  }, [alias?.id])

  const messagesQuery = useQuery({
    queryKey: ['messages', alias?.id],
    queryFn: () => api.listMessages(alias!.id),
    enabled: Boolean(alias?.id),
    refetchInterval: 5000,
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

  const messages = messagesQuery.data?.messages ?? []

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return messages
    return messages.filter((msg) => {
      return (
        (msg.from_name && msg.from_name.toLowerCase().includes(q)) ||
        msg.from_address.toLowerCase().includes(q) ||
        (msg.subject && msg.subject.toLowerCase().includes(q)) ||
        (msg.snippet && msg.snippet.toLowerCase().includes(q)) ||
        (msg.otp_code && msg.otp_code.toLowerCase().includes(q))
      )
    })
  }, [messages, searchQuery])

  if (!alias) {
    return (
      <section className="flex h-full flex-col items-center justify-center border-r border-border bg-surface px-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-canvas text-ink-muted">
          <Inbox className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-ink">Select a burner address</h2>
        <p className="mt-1.5 max-w-[260px] text-sm leading-relaxed text-ink-secondary">
          Pick an active burner on the left or create a new one to inspect incoming messages.
        </p>
      </section>
    )
  }

  const handleCopyOtp = (e: React.MouseEvent, msg: MessageSummary) => {
    e.stopPropagation()
    if (msg.otp_code) {
      void copyToClipboard(msg.otp_code, `Copied code ${msg.otp_code}`)
    }
  }

  return (
    <section className="flex h-full w-full flex-col border-r border-border bg-surface">
      <header className="border-b border-border bg-surface px-4 py-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onMobileBack}
              className="md:hidden shrink-0"
              aria-label="Back to burners"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>

            <h2 className="text-base font-semibold text-ink">Inbox</h2>
            <span className="inline-flex items-center justify-center rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 font-mono text-[13px] font-medium text-ink-secondary tabular-nums">
              {searchQuery.trim()
                ? `${filteredMessages.length}/${messages.length}`
                : messages.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => messagesQuery.refetch()}
                  disabled={messagesQuery.isFetching}
                  aria-label="Refresh inbox"
                >
                  <RefreshCw
                    className={cn('h-4 w-4', messagesQuery.isFetching && 'animate-spin')}
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh (auto-checks every 5s)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="default"
                  onClick={() => setBurnConfirmOpen(true)}
                  className="h-9 gap-1.5 px-3 text-sm text-danger hover:bg-danger-soft hover:text-danger"
                >
                  <Flame className="h-4 w-4" />
                  Burn
                </Button>
              </TooltipTrigger>
              <TooltipContent>Destroy alias and delete all messages</TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by sender, subject, or OTP..."
            aria-label="Search inbox"
            className="h-9 bg-canvas pl-9 pr-8 text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear inbox filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      <ScrollArea className="flex-1">
        {messagesQuery.isLoading ? (
          <div className="space-y-2.5 p-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl border border-border bg-canvas/70"
              />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Inbox className="h-5 w-5" />
            </div>
            <p className="mt-3.5 text-base font-semibold text-ink">Waiting for mail</p>
            <p className="mt-1.5 max-w-[280px] text-sm leading-relaxed text-ink-secondary">
              Send a message or sign up with{' '}
              <span className="font-mono text-[13px] font-medium text-ink break-all">
                {alias.address}
              </span>
              . Inbox refreshes every 5 seconds.
            </p>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Search className="h-5 w-5" />
            </div>
            <p className="mt-3 text-base font-semibold text-ink">No matching messages</p>
            <p className="mt-1 max-w-[260px] text-sm text-ink-secondary">
              Nothing in this inbox matches "{searchQuery.trim()}".
            </p>
            <Button
              size="default"
              variant="outline"
              onClick={() => setSearchQuery('')}
              className="mt-4"
            >
              Clear filter
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredMessages.map((msg) => {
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
                    'flex flex-col gap-1.5 px-4 py-3.5 text-left transition-colors cursor-pointer',
                    isSelected ? 'bg-ember-soft/65' : 'hover:bg-canvas/85',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {isUnread && (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full bg-ember"
                          aria-label="Unread"
                        />
                      )}
                      <span
                        className={cn(
                          'truncate text-[15px]',
                          isUnread ? 'font-semibold text-ink' : 'font-medium text-ink-secondary',
                        )}
                      >
                        {senderLabel}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[13px] text-ink-muted tabular-nums">
                      {formatRelativeTime(msg.received_at, now)}
                    </span>
                  </div>

                  <div
                    className={cn(
                      'truncate text-sm',
                      isUnread ? 'font-semibold text-ink' : 'font-medium text-ink/90',
                    )}
                  >
                    {msg.subject || '(No subject)'}
                  </div>

                  {msg.snippet && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-ink-secondary">
                      {msg.snippet}
                    </p>
                  )}

                  {(msg.otp_code || msg.has_attachments === 1 || msg.forwarded === 1) && (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {msg.otp_code && (
                        <button
                          type="button"
                          onClick={(e) => handleCopyOtp(e, msg)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-ember-border bg-ember-soft px-2.5 py-1 font-mono text-[13px] font-semibold text-ember-ink hover:bg-ember hover:text-white transition-colors cursor-pointer"
                          title="Copy verification code"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>{msg.otp_code}</span>
                        </button>
                      )}
                      {msg.has_attachments === 1 && (
                        <Badge variant="default" className="gap-1">
                          <Paperclip className="h-3 w-3" />
                          Attachment
                        </Badge>
                      )}
                      {msg.forwarded === 1 && (
                        <Badge variant="success" className="gap-1">
                          <Forward className="h-3 w-3" />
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
              <span className="font-mono text-sm text-ink break-all">{alias.address}</span> and all
              of its stored messages and attachments will be permanently deleted. Future mail to
              this address will no longer be delivered here.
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
