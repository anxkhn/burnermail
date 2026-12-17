import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Clock, MailCheck, Pencil, RefreshCw, Send } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { UserRecord } from '@/lib/types'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'
import { Input } from './ui/input'

interface ForwardingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: UserRecord
}

function getSuggestedForwardingEmail(userEmail: string): string {
  const parts = userEmail.split('@')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return ''
  const baseLocal = parts[0].split('+')[0]
  return `${baseLocal}+burner@${parts[1]}`
}

export function ForwardingDialog({ open, onOpenChange, user }: ForwardingDialogProps) {
  const queryClient = useQueryClient()
  const defaultEmail = user.forwarding_email || getSuggestedForwardingEmail(user.email)

  const [email, setEmail] = useState(defaultEmail)
  const [verified, setVerified] = useState(Boolean(user.forwarding_verified))
  const [isEditingVerified, setIsEditingVerified] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setEmail(user.forwarding_email || getSuggestedForwardingEmail(user.email))
      setVerified(Boolean(user.forwarding_verified))
      setIsEditingVerified(false)
      setStatusMessage(null)
    }
  }, [open, user.email, user.forwarding_email, user.forwarding_verified])

  const saveMutation = useMutation({
    mutationFn: () => api.saveForwardingEmail(email.trim()),
    onSuccess: (res) => {
      setVerified(res.forwarding_verified)
      setStatusMessage(res.message)
      queryClient.invalidateQueries({ queryKey: ['me'] })
      if (res.forwarding_verified) {
        setIsEditingVerified(false)
        toast.success('Forwarding address is verified')
      } else {
        setIsEditingVerified(false)
        toast.success('Verification email sent')
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not save forwarding address')
    },
  })

  const checkMutation = useMutation({
    mutationFn: () => api.checkForwardingStatus(),
    onSuccess: (res) => {
      setVerified(res.forwarding_verified)
      if (res.forwarding_email) setEmail(res.forwarding_email)
      queryClient.invalidateQueries({ queryKey: ['me'] })
      if (res.forwarding_verified) {
        setIsEditingVerified(false)
        setStatusMessage('Destination verified. You can enable forwarding on any burner alias.')
        toast.success('Forwarding address verified')
      } else {
        setStatusMessage(
          'Still waiting for Cloudflare verification. Open Gmail, click the verification link, then check again.',
        )
        toast.info('Not verified yet')
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not check verification status')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      toast.error('Enter a destination email address')
      return
    }
    saveMutation.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-ember" />
              Forwarding settings
            </DialogTitle>
            <Badge variant={verified ? 'success' : 'warning'}>
              {verified ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Verified
                </>
              ) : (
                <>
                  <Clock className="h-3 w-3" />
                  Unverified
                </>
              )}
            </Badge>
          </div>
          <DialogDescription>
            Forward messages from selected burner aliases straight to your real inbox.
          </DialogDescription>
        </DialogHeader>

        {verified && !isEditingVerified ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-success/30 bg-success-soft/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Forwarding destination verified
              </div>
              <p className="font-mono text-sm font-medium text-ink break-all">
                {user.forwarding_email || email}
              </p>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Toggle the Forward switch in the top bar on any active burner to deliver copies to
                this inbox.
              </p>
            </div>

            {statusMessage && (
              <div className="rounded-lg border border-ember-border bg-ember-soft px-4 py-3 text-sm text-ember-ink">
                {statusMessage}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setIsEditingVerified(true)}
              >
                <Pencil className="h-4 w-4" />
                Change destination
              </Button>
              <Button type="button" size="default" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl border border-border bg-canvas p-4 space-y-3">
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ember text-[13px] font-semibold text-white">
                  1
                </span>
                <div className="text-sm leading-relaxed text-ink-secondary">
                  <span className="font-semibold text-ink">Step 1:</span> Enter your Gmail or{' '}
                  <span className="font-mono text-[13px] text-ink">+burner</span> address and click{' '}
                  <span className="font-medium text-ink">Send verification email</span>. Cloudflare
                  emails a one-time consent link.
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-[13px] font-semibold text-ink">
                  2
                </span>
                <div className="text-sm leading-relaxed text-ink-secondary">
                  <span className="font-semibold text-ink">Step 2:</span> Open Gmail, click
                  Cloudflare's verification link, then click{' '}
                  <span className="font-medium text-ink">Check verification status</span> below.
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="forwarding-email" className="text-sm font-medium text-ink">
                Destination Gmail or +burner address
              </label>
              <Input
                id="forwarding-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you+burner@gmail.com"
                className="font-mono text-sm"
                required
              />
            </div>

            {statusMessage && (
              <div className="rounded-lg border border-ember-border bg-ember-soft px-4 py-3 text-sm text-ember-ink">
                {statusMessage}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {verified && isEditingVerified ? (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => {
                    setEmail(user.forwarding_email || getSuggestedForwardingEmail(user.email))
                    setIsEditingVerified(false)
                  }}
                >
                  Cancel
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => checkMutation.mutate()}
                  disabled={checkMutation.isPending || !email.trim()}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${checkMutation.isPending ? 'animate-spin' : ''}`}
                  />
                  {checkMutation.isPending ? 'Checking...' : 'Check verification status'}
                </Button>
              )}

              <Button
                type="submit"
                size="default"
                disabled={saveMutation.isPending || !email.trim()}
              >
                <Send className="h-4 w-4" />
                {saveMutation.isPending ? 'Sending...' : 'Send verification email'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
