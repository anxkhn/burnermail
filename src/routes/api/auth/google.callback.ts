import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import {
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  buildCookie,
  createSession,
  exchangeGoogleCode,
  parseCookies,
  upsertGoogleUser,
} from '@/lib/auth'

export const Route = createFileRoute('/api/auth/google/callback')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const env = getEnv()
        const url = new URL(request.url)
        const code = url.searchParams.get('code')
        const state = url.searchParams.get('state')
        const errorParam = url.searchParams.get('error')

        if (errorParam) {
          return Response.redirect(
            new URL(`/?auth_error=${encodeURIComponent(errorParam)}`, url.origin),
            302,
          )
        }

        const cookies = parseCookies(request.headers.get('cookie'))
        const expectedState = cookies[OAUTH_STATE_COOKIE]

        if (!code || !state || !expectedState || state !== expectedState) {
          return Response.redirect(new URL('/?auth_error=invalid_state', url.origin), 302)
        }

        try {
          const profile = await exchangeGoogleCode(env, code, request.url)
          const user = await upsertGoogleUser(env, profile)
          const sessionId = await createSession(env, user.id)
          const isSecure = url.protocol === 'https:'

          const headers = new Headers({
            Location: new URL('/', url.origin).toString(),
          })
          headers.append(
            'Set-Cookie',
            buildCookie(SESSION_COOKIE, sessionId, {
              maxAge: 14 * 24 * 60 * 60,
              secure: isSecure,
            }),
          )
          headers.append(
            'Set-Cookie',
            buildCookie(OAUTH_STATE_COOKIE, '', {
              maxAge: 0,
              secure: isSecure,
            }),
          )

          return new Response(null, { status: 302, headers })
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'oauth_failed'
          console.error('Google OAuth callback error:', msg)
          return Response.redirect(
            new URL(`/?auth_error=${encodeURIComponent('oauth_failed')}`, url.origin),
            302,
          )
        }
      },
    },
  },
})
