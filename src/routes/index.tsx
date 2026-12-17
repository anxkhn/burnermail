import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { BrandMark } from '@/components/BrandMark'
import { LoginScreen } from '@/components/LoginScreen'
import { MailWorkspace } from '@/components/MailWorkspace'
import { StatusScreen } from '@/components/StatusScreen'
import { api } from '@/lib/api'

interface IndexSearch {
  auth_error?: string
}

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): IndexSearch => ({
    auth_error: typeof search.auth_error === 'string' ? search.auth_error : undefined,
  }),
  component: HomePage,
})

function HomePage() {
  const { auth_error } = Route.useSearch()
  const queryClient = useQueryClient()

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: api.getMe,
    retry: false,
  })

  const logoutMutation = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear()
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast.success('Signed out')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not sign out')
    },
  })

  if (meQuery.isLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4">
        <div className="flex flex-col items-center gap-3">
          <BrandMark size="lg" />
          <div className="h-1 w-28 overflow-hidden rounded-full bg-border">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-ember" />
          </div>
        </div>
      </main>
    )
  }

  if (meQuery.isError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center">
        <BrandMark size="md" />
        <p className="mt-4 text-base font-medium text-ink">Could not reach BurnerMail API</p>
        <p className="mt-1.5 text-sm text-ink-secondary">
          {meQuery.error instanceof Error ? meQuery.error.message : 'Please refresh and try again.'}
        </p>
      </main>
    )
  }

  const user = meQuery.data?.user ?? null
  const domains = meQuery.data?.domains ?? []

  if (!user) {
    return <LoginScreen authError={auth_error} />
  }

  if (user.status !== 'approved') {
    return (
      <StatusScreen
        user={user}
        onSignOut={() => logoutMutation.mutate()}
        isSigningOut={logoutMutation.isPending}
      />
    )
  }

  return (
    <MailWorkspace
      user={user}
      domains={domains}
      onSignOut={() => logoutMutation.mutate()}
    />
  )
}
