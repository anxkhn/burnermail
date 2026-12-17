import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { getEnv } from '@/env'
import { requireApprovedUser } from '@/lib/auth'
import { MAX_EXPIRY_MS, getExpiryMs } from '@/lib/constants'
import type { AliasRecord } from '@/lib/types'

const patchAliasSchema = z.object({
  forward_enabled: z.boolean().optional(),
  label: z.string().trim().max(80).nullable().optional(),
  extend_preset: z.enum(['10m', '1h', '24h', '7d', '30d']).optional(),
})

export const Route = createFileRoute('/api/aliases/$aliasId')({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()
          const now = Date.now()

          const existing = await env.DB.prepare(
            `SELECT a.*, d.domain
             FROM aliases a
             JOIN domains d ON d.id = a.domain_id
             WHERE a.id = ? AND a.user_id = ? AND a.burned_at IS NULL
             LIMIT 1`,
          )
            .bind(params.aliasId, user.id)
            .first<AliasRecord>()

          if (!existing || existing.expires_at <= now) {
            return Response.json({ error: 'Alias not found or already expired.' }, { status: 404 })
          }

          const body = await request.json()
          const parsed = patchAliasSchema.safeParse(body)
          if (!parsed.success) {
            return Response.json({ error: 'Invalid update payload.' }, { status: 400 })
          }

          const { forward_enabled, label, extend_preset } = parsed.data

          let nextForward = existing.forward_enabled
          if (typeof forward_enabled === 'boolean') {
            if (forward_enabled && (!user.forwarding_email || user.forwarding_verified !== 1)) {
              return Response.json(
                { error: 'Verify your forwarding email in Settings before enabling forwarding.' },
                { status: 400 },
              )
            }
            nextForward = forward_enabled ? 1 : 0
          }

          const nextLabel = label !== undefined ? label : existing.label
          let nextExpires = existing.expires_at
          if (extend_preset) {
            const addMs = getExpiryMs(extend_preset)
            const base = Math.max(existing.expires_at, now)
            nextExpires = Math.min(base + addMs, now + MAX_EXPIRY_MS)
          }

          await env.DB.prepare(
            `UPDATE aliases
             SET forward_enabled = ?, label = ?, expires_at = ?
             WHERE id = ?`,
          )
            .bind(nextForward, nextLabel, nextExpires, existing.id)
            .run()

          return Response.json({
            alias: {
              ...existing,
              forward_enabled: nextForward,
              label: nextLabel,
              expires_at: nextExpires,
            },
          })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to update alias' }, { status: 500 })
        }
      },

      // Burn alias immediately: mark burned_at (so future mail is rejected) and delete stored messages + R2 attachments
      DELETE: async ({ request, params }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()
          const now = Date.now()

          const existing = await env.DB.prepare(
            'SELECT id FROM aliases WHERE id = ? AND user_id = ? LIMIT 1',
          )
            .bind(params.aliasId, user.id)
            .first<{ id: string }>()

          if (!existing) {
            return Response.json({ error: 'Alias not found.' }, { status: 404 })
          }

          // Delete R2 attachment objects
          const atts = await env.DB.prepare(
            `SELECT att.r2_key
             FROM attachments att
             JOIN messages m ON m.id = att.message_id
             WHERE m.alias_id = ?`,
          )
            .bind(existing.id)
            .all<{ r2_key: string }>()

          if (atts.results.length > 0) {
            await env.ATTACHMENTS.delete(atts.results.map((r) => r.r2_key))
          }

          await env.DB.prepare('DELETE FROM messages WHERE alias_id = ?').bind(existing.id).run()
          await env.DB.prepare('UPDATE aliases SET burned_at = ?, message_count = 0 WHERE id = ?')
            .bind(now, existing.id)
            .run()

          return Response.json({ ok: true })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to burn alias' }, { status: 500 })
        }
      },
    },
  },
})
