import { Clock, LogOut, ShieldX } from 'lucide-react'
import type { UserRecord } from '@/lib/types'
import { BrandMark } from './BrandMark'
import { Badge } from './ui/badge'
import { Button } from './ui/button'

interface StatusScreenProps {
  user: UserRecord
  onSignOut: () => void
  isSigningOut: boolean
}

export function StatusScreen({ user, onSignOut, isSigningOut }: StatusScreenProps) {
  const isRejected = user.status === 'rejected'

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[420px] rounded-2xl border border-border bg-surface p-7 shadow-xs">
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <BrandMark size="md" />
            <Badge variant={isRejected ? 'danger' : 'warning'}>
              {isRejected ? (
                <>
                  <ShieldX className="h-3 w-3" />
                  Access denied
                </>
              ) : (
                <>
                  <Clock className="h-3 w-3" />
                  Pending approval
                </>
              )}
            </Badge>
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-semibold tracking-[-0.02em] text-ink">
              {isRejected ? 'Your account was not approved' : 'Waiting for admin approval'}
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">
              {isRejected
                ? 'An administrator declined access for this account. Reach out to the workspace owner if you think this is a mistake.'
                : 'Your request has been recorded. Once an administrator approves your account and assigns domains, refresh this page to start creating burner addresses.'}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-canvas px-4 py-3">
            <div className="text-[13px] font-medium text-ink-muted">Signed in as</div>
            <div className="mt-0.5 font-mono text-sm text-ink break-all">{user.email}</div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Button
              variant="outline"
              size="default"
              onClick={() => window.location.reload()}
            >
              Check status
            </Button>
            <Button
              variant="ghost"
              size="default"
              onClick={onSignOut}
              disabled={isSigningOut}
            >
              <LogOut className="h-4 w-4" />
              {isSigningOut ? 'Signing out...' : 'Sign out'}
            </Button>
          </div>
        </div>
      </div>
    </main>
  )
}
