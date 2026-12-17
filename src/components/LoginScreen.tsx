import { AlertCircle } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { Button } from './ui/button'

interface LoginScreenProps {
  authError?: string | null
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Google sign-in was cancelled. Try again when ready.',
  invalid_state: 'Your sign-in session expired. Please try again.',
  oauth_failed: 'Could not complete Google sign-in. Please try again.',
}

export function LoginScreen({ authError }: LoginScreenProps) {
  const errorMessage = authError
    ? AUTH_ERROR_MESSAGES[authError] ?? `Sign-in failed (${authError}). Please try again.`
    : null

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[380px] rounded-2xl border border-border bg-surface p-7 shadow-xs">
        <div className="flex flex-col items-start gap-5">
          <BrandMark size="lg" />

          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-[-0.025em] text-ink">
              Sign in to your inbox
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Disposable email aliases on your own domains, with live OTP capture and automatic expiry.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex w-full items-start gap-2.5 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          <Button asChild variant="dark" size="lg" className="w-full h-11 text-sm font-medium">
            <a href="/api/auth/google">
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
                />
                <path
                  fill="#34A853"
                  d="M3.3 7.3l3.2 2.3C7.4 7.5 9.5 6 12 6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2c-3.8 0-7.1 2.2-8.7 5.1z"
                />
                <path
                  fill="#FBBC05"
                  d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.8-5.6-4.2l-3.2 2.5c1.6 3.3 5 5.6 8.8 5.6z"
                />
                <path
                  fill="#4285F4"
                  d="M21.5 13.2c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.4-1.1 2.5-2.1 3.2l3 2.5c1.8-1.6 3.1-4.1 3.1-8.3z"
                />
              </svg>
              Continue with Google
            </a>
          </Button>

          <p className="text-[13px] text-ink-muted">
            Access is invite-only. New accounts require administrator approval.
          </p>
        </div>
      </div>
    </main>
  )
}
