import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { getEnv } from '@/env'
import { generateId, requireAdmin } from '@/lib/auth'
import { enableEmailRoutingAndCatchAllWorker, listAccountZones } from '@/lib/cf-api'
import type { DomainRecord } from '@/lib/types'

const patchDomainSchema = z.object({
  domain_id: z.string().min(1),
  enabled: z.boolean().optional(),
  fallback_forward_to: z.string().email().nullable().optional(),
  wire_worker: z.boolean().optional(),
})

export const Route = createFileRoute('/api/admin/domains')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          await requireAdmin(request)
          const env = getEnv()
          const rows = await env.DB.prepare('SELECT * FROM domains ORDER BY domain ASC').all<DomainRecord>()
          return Response.json({ domains: rows.results })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to load domains' }, { status: 500 })
        }
      },

      // Sync all zones from Cloudflare account
      POST: async ({ request }) => {
        try {
          await requireAdmin(request)
          const env = getEnv()
          const zones = await listAccountZones(env)
          const now = Date.now()
          let added = 0
          let updated = 0

          for (const zItem of zones) {
            const status: 'active' | 'pending' = zItem.status === 'active' ? 'active' : 'pending'
            const existing = await env.DB.prepare('SELECT id FROM domains WHERE zone_id = ?')
              .bind(zItem.id)
              .first<{ id: string }>()

            if (existing) {
              await env.DB.prepare('UPDATE domains SET status = ?, updated_at = ? WHERE id = ?')
                .bind(status, now, existing.id)
                .run()
              updated++
            } else {
              await env.DB.prepare(
                `INSERT INTO domains (id, zone_id, domain, enabled, fallback_forward_to, status, created_at, updated_at)
                 VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`,
              )
                .bind(
                  generateId('dom'),
                  zItem.id,
                  zItem.name.toLowerCase(),
                  status === 'active' ? 1 : 0,
                  status,
                  now,
                  now,
                )
                .run()
              added++
            }
          }

          const rows = await env.DB.prepare('SELECT * FROM domains ORDER BY domain ASC').all<DomainRecord>()
          return Response.json({ domains: rows.results, added, updated })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to sync Cloudflare domains' },
            { status: 500 },
          )
        }
      },

      // Update domain settings or wire Cloudflare Email Routing catch-all to burnermail Worker
      PATCH: async ({ request }) => {
        try {
          await requireAdmin(request)
          const env = getEnv()
          const body = await request.json()
          const parsed = patchDomainSchema.safeParse(body)
          if (!parsed.success) {
            return Response.json({ error: 'Invalid domain update.' }, { status: 400 })
          }

          const { domain_id, enabled, fallback_forward_to, wire_worker } = parsed.data
          const dom = await env.DB.prepare('SELECT * FROM domains WHERE id = ?')
            .bind(domain_id)
            .first<DomainRecord>()

          if (!dom) {
            return Response.json({ error: 'Domain not found.' }, { status: 404 })
          }

          if (wire_worker) {
            await enableEmailRoutingAndCatchAllWorker(env, dom.zone_id, 'burnermail')
          }

          if (typeof enabled === 'boolean') {
            await env.DB.prepare('UPDATE domains SET enabled = ?, updated_at = ? WHERE id = ?')
              .bind(enabled ? 1 : 0, Date.now(), dom.id)
              .run()
          }

          if (fallback_forward_to !== undefined) {
            await env.DB.prepare(
              'UPDATE domains SET fallback_forward_to = ?, updated_at = ? WHERE id = ?',
            )
              .bind(fallback_forward_to, Date.now(), dom.id)
              .run()
          }

          const updated = await env.DB.prepare('SELECT * FROM domains WHERE id = ?')
            .bind(dom.id)
            .first<DomainRecord>()

          return Response.json({ domain: updated })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to update domain' },
            { status: 500 },
          )
        }
      },
    },
  },
})
