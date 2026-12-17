import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import { SESSION_COOKIE, buildCookie, deleteSession, parseCookies } from '@/lib/auth'

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = getEnv()
        const cookies = parseCookies(request.headers.get('cookie'))
        const sid = cookies[SESSION_COOKIE]
        if (sid) {
          await deleteSession(env, sid)
        }
        const isSecure = new URL(request.url).protocol === 'https:'
        return Response.json(
          { ok: true },
          {
            headers: {
              'Set-Cookie': buildCookie(SESSION_COOKIE, '', {
                maxAge: 0,
                secure: isSecure,
              }),
            },
          },
        )
      },
    },
  },
})
