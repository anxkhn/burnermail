import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import {
  OAUTH_STATE_COOKIE,
  buildCookie,
  buildGoogleAuthUrl,
  randomHex,
} from '@/lib/auth'

export const Route = createFileRoute('/api/auth/google')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const env = getEnv()
        const state = randomHex(24)
        const url = buildGoogleAuthUrl(env, state, request.url)
        const isSecure = new URL(request.url).protocol === 'https:'

        return new Response(null, {
          status: 302,
          headers: {
            Location: url,
            'Set-Cookie': buildCookie(OAUTH_STATE_COOKIE, state, {
              maxAge: 600,
              secure: isSecure,
            }),
          },
        })
      },
    },
  },
})
