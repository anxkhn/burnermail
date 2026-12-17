import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Flame, Forward, Lock, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { EXPIRY_PRESETS, type ExpiryPresetId } from '@/lib/constants'
import { copyToClipboard } from '@/lib/format'
import type { AliasRecord, DomainRecord, UserRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Switch } from './ui/switch'

interface NewBurnerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: UserRecord
  domains: DomainRecord[]
  onCreated: (alias: AliasRecord) => void
  onOpenForwarding: () => void
}

export function NewBurnerDialog({
  open,
  onOpenChange,
  user,
  domains,
  onCreated,
  onOpenForwarding,
}: NewBurnerDialogProps) {
  const queryClient = useQueryClient()
  const activeDomains = domains.filter((d) => d.enabled === 1)
  const isAdmin = user.role === 'admin'
  const isForwardingVerified = Boolean(user.forwarding_verified)

  const [domainId, setDomainId] = useState<string>('')
  const [expiry, setExpiry] = useState<ExpiryPresetId>('10m')
  const [label, setLabel] = useState('')
  const [customPrefix, setCustomPrefix] = useState('')
  const [forwardEnabled, setForwardEnabled] = useState(false)

  useEffect(() => {
    if (open) {
      setDomainId(activeDomains[0]?.id ?? '')
      setExpiry('10m')
      setLabel('')
      setCustomPrefix('')
      setForwardEnabled(false)
    }
    // Reset only when the dialog opens, not on background domain refetches
  }, [open])

  const selectedDomain = activeDomains.find((d) => d.id === domainId)

  const createMutation = useMutation({
    mutationFn: () =>
      api.createAlias({
        domain_id: domainId,
        expiry,
        forward_enabled: isForwardingVerified ? forwardEnabled : false,
        label: label.trim() || undefined,
        custom_local_part: isAdmin && customPrefix.trim() ? customPrefix.trim().toLowerCase() : undefined,
      }),
    onSuccess: ({ alias }) => {
      queryClient.setQueryData<{ aliases: AliasRecord[] }>(['aliases'], (prev) => ({
        aliases: [alias, ...(prev?.aliases ?? []).filter((a) => a.id !== alias.id)],
      }))
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      onCreated(alias)
      onOpenChange(false)
      void copyToClipboard(alias.address, `Created and copied ${alias.address}`)
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not create burner address')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!domainId) {
      toast.error('Select a domain first')
      return
    }
    createMutation.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-ember" />
            New burner address
          </DialogTitle>
          <DialogDescription>
            Receive mail and OTP codes immediately. Messages are purged when the alias expires or is burned.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="burner-domain" className="text-sm font-medium text-ink">
              Domain
            </label>
            {activeDomains.length === 0 ? (
              <div className="rounded-lg border border-warning-border bg-warning-soft px-3.5 py-2.5 text-sm text-warning">
                No domains are enabled for your account yet. Ask an administrator to assign one.
              </div>
            ) : (
              <Select value={domainId} onValueChange={setDomainId}>
                <SelectTrigger id="burner-domain" className="font-mono text-sm">
                  <SelectValue placeholder="Choose domain" />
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
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink">Expires in</span>
              <span className="text-[13px] text-ink-muted">Maximum 30 days</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Expiry preset">
              {EXPIRY_PRESETS.map((preset) => {
                const selected = expiry === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setExpiry(preset.id)}
                    className={cn(
                      'h-9 rounded-lg border font-mono text-sm font-medium transition-colors cursor-pointer',
                      selected
                        ? 'border-ember bg-ember-soft text-ember-ink'
                        : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink',
                    )}
                  >
                    {preset.shortLabel}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="burner-label" className="text-sm font-medium text-ink">
              Label <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <Input
              id="burner-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Figma trial, newsletter, checkout"
              maxLength={60}
            />
          </div>

          {isAdmin ? (
            <div className="space-y-1.5">
              <label htmlFor="burner-prefix" className="text-sm font-medium text-ink">
                Custom prefix <span className="font-normal text-ink-muted">(admin, optional)</span>
              </label>
              <div className="flex items-center rounded-lg border border-border bg-surface focus-within:border-ember focus-within:ring-2 focus-within:ring-ember/15">
                <input
                  id="burner-prefix"
                  type="text"
                  value={customPrefix}
                  onChange={(e) => setCustomPrefix(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))}
                  placeholder="auto-generated"
                  maxLength={64}
                  className="h-9 w-full bg-transparent px-3 font-mono text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                />
                {selectedDomain && (
                  <span className="shrink-0 border-l border-border bg-surface-subtle px-3 py-2 font-mono text-sm text-ink-secondary rounded-r-lg">
                    @{selectedDomain.domain}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink-secondary">
              <Sparkles className="h-4 w-4 shrink-0 text-ember" />
              <span>A realistic random address is generated automatically.</span>
            </div>
          )}

          <div className="rounded-lg border border-border bg-canvas px-3.5 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                  <Forward className="h-4 w-4 text-ink-secondary" />
                  Forward incoming mail
                </div>
                {isForwardingVerified && user.forwarding_email ? (
                  <p className="font-mono text-[13px] text-ink-secondary break-all">
                    Copies go to {user.forwarding_email}
                  </p>
                ) : (
                  <p className="text-[13px] text-ink-secondary">
                    Verify a destination email first.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false)
                        onOpenForwarding()
                      }}
                      className="font-medium text-ember hover:underline cursor-pointer"
                    >
                      Set up forwarding
                    </button>
                  </p>
                )}
              </div>
              {isForwardingVerified ? (
                <Switch
                  checked={forwardEnabled}
                  onCheckedChange={setForwardEnabled}
                  aria-label="Forward incoming mail"
                />
              ) : (
                <div className="flex items-center gap-1.5 text-ink-muted">
                  <Lock className="h-4 w-4" />
                  <Switch checked={false} disabled aria-label="Forward incoming mail disabled" />
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || activeDomains.length === 0 || !domainId}
            >
              {createMutation.isPending ? 'Creating...' : 'Create burner'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
