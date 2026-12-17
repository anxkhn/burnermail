import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Clock, MailCheck, RefreshCw, Send } from 'lucide-react'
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

export function ForwardingDialog({ open, onOpenChange, user }: ForwardingDialogProps) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState(user.forwarding_email ?? '')
  const [verified, setVerified] = useState(Boolean(user.forwarding_verified))
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setEmail(user.forwarding_email ?? '')
      setVerified(Boolean(user.forwarding_verified))
      setStatusMessage(null)
    }
  }, [open, user.forwarding_email, user.forwarding_verified])

  const saveMutation = useMutation({
    mutationFn: () => api.saveForwardingEmail(email.trim()),
    onSuccess: (res) => {
      setVerified(res.forwarding_verified)
      setStatusMessage(res.message)
      queryClient.invalidateQueries({ queryKey: ['me'] })
      if (res.forwarding_verified) {
        toast.success('Forwarding address is verified')
      } else {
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
        setStatusMessage('Destination verified. You can enable forwarding on any burner alias.')
        toast.success('Forwarding address verified')
      } else {
        setStatusMessage('Still waiting for Cloudflare verification. Check your inbox and click the link.')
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
            Optionally forward messages from selected burner aliases to your real inbox.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="forwarding-email" className="text-xs font-medium text-ink">
              Destination Gmail or email address
            </label>
            <Input
              id="forwarding-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you+burners@gmail.com"
              className="font-mono text-xs"
              required
            />
          </div>

          <div className="rounded-lg border border-border bg-canvas px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
            Cloudflare Email Routing sends a one-time verification link to this address. Click the link in that email, then check status here to unlock per-alias forwarding.
          </div>

          {statusMessage && (
            <div className="rounded-lg border border-ember-border bg-ember-soft px-3.5 py-2.5 text-xs text-ember-ink">
              {statusMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => checkMutation.mutate()}
              disabled={checkMutation.isPending || !email.trim()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkMutation.isPending ? 'animate-spin' : ''}`} />
              {checkMutation.isPending ? 'Checking...' : 'Check verification status'}
            </Button>

            <Button type="submit" size="sm" disabled={saveMutation.isPending || !email.trim()}>
              <Send className="h-3.5 w-3.5" />
              {saveMutation.isPending ? 'Sending...' : 'Send verification email'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
