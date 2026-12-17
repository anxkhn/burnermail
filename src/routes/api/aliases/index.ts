import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { getEnv } from '@/env'
import { generateId, requireApprovedUser } from '@/lib/auth'
import {
  MAX_EXPIRY_MS,
  RESERVED_LOCAL_PARTS,
  getExpiryMs,
  isValidLocalPart,
} from '@/lib/constants'
import { generateRealisticLocalPart } from '@/lib/alias-generator'
import { listZoneLiteralLocalParts } from '@/lib/cf-api'
import type { AliasRecord, DomainRecord } from '@/lib/types'

const createAliasSchema = z.object({
  domain_id: z.string().min(1),
  expiry: z.enum(['10m', '1h', '24h', '7d', '30d']).default('10m'),
  forward_enabled: z.boolean().default(false),
  custom_local_part: z.string().trim().max(64).optional(),
  label: z.string().trim().max(80).optional(),
})

export const Route = createFileRoute('/api/aliases/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()
          const now = Date.now()

          const rows = await env.DB.prepare(
            `SELECT a.*, d.domain,
                    (SELECT COUNT(*) FROM messages m WHERE m.alias_id = a.id AND m.is_read = 0) AS unread_count
             FROM aliases a
             JOIN domains d ON d.id = a.domain_id
             WHERE a.user_id = ? AND a.burned_at IS NULL AND a.expires_at > ?
             ORDER BY a.created_at DESC`,
          )
            .bind(user.id, now)
            .all<AliasRecord>()

          return Response.json({ aliases: rows.results })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to load aliases' }, { status: 500 })
        }
      },

      POST: async ({ request }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()
          const body = await request.json()
          const parsed = createAliasSchema.safeParse(body)
          if (!parsed.success) {
            return Response.json({ error: 'Invalid alias request.' }, { status: 400 })
          }

          const { domain_id, expiry, forward_enabled, custom_local_part, label } = parsed.data

          // Check domain exists & is active/enabled
          const domain = await env.DB.prepare(
            `SELECT * FROM domains WHERE id = ? AND enabled = 1 AND status = 'active' LIMIT 1`,
          )
            .bind(domain_id)
            .first<DomainRecord>()

          if (!domain) {
            return Response.json({ error: 'Selected domain is not available.' }, { status: 400 })
          }

          // If non-admin, enforce per-user domain allowlist when configured
          if (user.role !== 'admin') {
            const assignedCount = await env.DB.prepare(
              'SELECT COUNT(*) AS cnt FROM user_domains WHERE user_id = ?',
            )
              .bind(user.id)
              .first<{ cnt: number }>()

            if ((assignedCount?.cnt ?? 0) > 0) {
              const allowed = await env.DB.prepare(
                'SELECT 1 AS ok FROM user_domains WHERE user_id = ? AND domain_id = ?',
              )
                .bind(user.id, domain.id)
                .first()
              if (!allowed) {
                return Response.json(
                  { error: 'You do not have permission to use this domain.' },
                  { status: 403 },
                )
              }
            }
          }

          // Only admin can specify custom local part
          if (custom_local_part && user.role !== 'admin') {
            return Response.json(
              { error: 'Custom prefixes are restricted to admins.' },
              { status: 403 },
            )
          }

          // Forwarding requires verified forwarding address
          if (forward_enabled && (!user.forwarding_email || user.forwarding_verified !== 1)) {
            return Response.json(
              {
                error:
                  'Verify your forwarding destination email via Cloudflare before enabling forwarding.',
              },
              { status: 400 },
            )
          }

          // Gather literal Cloudflare rules on this zone so we never shadow them
          const zoneLiterals = await listZoneLiteralLocalParts(env, domain.zone_id)

          let localPart = ''
          if (custom_local_part) {
            const candidate = custom_local_part.toLowerCase()
            if (!isValidLocalPart(candidate)) {
              return Response.json(
                { error: 'Prefix must be 2-64 chars (lowercase letters, digits, dots, hyphens).' },
                { status: 400 },
              )
            }
            if (RESERVED_LOCAL_PARTS.has(candidate) || zoneLiterals.has(candidate)) {
              return Response.json(
                { error: `"${candidate}" is reserved and cannot be used as a temporary address.` },
                { status: 400 },
              )
            }
            const full = `${candidate}@${domain.domain}`
            const collision = await env.DB.prepare(
              'SELECT id FROM aliases WHERE address = ? LIMIT 1',
            )
              .bind(full)
              .first()
            if (collision) {
              return Response.json(
                { error: `${full} was already used. Pick a different prefix.` },
                { status: 409 },
              )
            }
            localPart = candidate
          } else {
            // Generate realistic Faker-based name with collision retry
            for (let attempt = 0; attempt < 10; attempt++) {
              const candidate = generateRealisticLocalPart(zoneLiterals, attempt)
              const full = `${candidate}@${domain.domain}`
              const exists = await env.DB.prepare(
                'SELECT id FROM aliases WHERE address = ? LIMIT 1',
              )
                .bind(full)
                .first()
              if (!exists) {
                localPart = candidate
                break
              }
            }
            if (!localPart) {
              return Response.json(
                { error: 'Could not generate a unique address. Please try again.' },
                { status: 500 },
              )
            }
          }

          const now = Date.now()
          const ttlMs = Math.min(getExpiryMs(expiry), MAX_EXPIRY_MS)
          const expiresAt = now + ttlMs
          const address = `${localPart}@${domain.domain}`
          const id = generateId('als')

          await env.DB.prepare(
            `INSERT INTO aliases (
               id, user_id, domain_id, local_part, address, label,
               forward_enabled, expires_at, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(
              id,
              user.id,
              domain.id,
              localPart,
              address,
              label || null,
              forward_enabled ? 1 : 0,
              expiresAt,
              now,
            )
            .run()

          const created: AliasRecord = {
            id,
            user_id: user.id,
            domain_id: domain.id,
            domain: domain.domain,
            local_part: localPart,
            address,
            label: label || null,
            forward_enabled: forward_enabled ? 1 : 0,
            expires_at: expiresAt,
            burned_at: null,
            message_count: 0,
            unread_count: 0,
            last_message_at: null,
            created_at: now,
          }

          return Response.json({ alias: created }, { status: 201 })
        } catch (err) {
          if (err instanceof Response) return err
          console.error('Create alias error:', err)
          return Response.json({ error: 'Failed to create alias' }, { status: 500 })
        }
      },
    },
  },
})
