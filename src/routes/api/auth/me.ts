import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import { getUserFromRequest } from '@/lib/auth'
import type { DomainRecord } from '@/lib/types'

export const Route = createFileRoute('/api/auth/me')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const env = getEnv()
        const user = await getUserFromRequest(request)
        if (!user) {
          return Response.json({ user: null, domains: [] })
        }

        let domains: DomainRecord[] = []
        if (user.status === 'approved') {
          if (user.role === 'admin') {
            const res = await env.DB.prepare(
              `SELECT * FROM domains WHERE enabled = 1 AND status = 'active' ORDER BY domain ASC`,
            ).all<DomainRecord>()
            domains = res.results
          } else {
            // Check user_domains; if none assigned explicitly, return all enabled active domains
            const assigned = await env.DB.prepare(
              `SELECT d.*
               FROM domains d
               JOIN user_domains ud ON ud.domain_id = d.id
               WHERE ud.user_id = ? AND d.enabled = 1 AND d.status = 'active'
               ORDER BY d.domain ASC`,
            )
              .bind(user.id)
              .all<DomainRecord>()

            if (assigned.results.length > 0) {
              domains = assigned.results
            } else {
              const allActive = await env.DB.prepare(
                `SELECT * FROM domains WHERE enabled = 1 AND status = 'active' ORDER BY domain ASC`,
              ).all<DomainRecord>()
              domains = allActive.results
            }
          }
        }

        return Response.json({ user, domains })
      },
    },
  },
})
