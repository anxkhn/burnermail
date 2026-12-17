import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { getEnv } from '@/env'
import { generateId, requireAdmin } from '@/lib/auth'
import type { AdminUserView, UserRecord } from '@/lib/types'

const preApproveSchema = z.object({
  email: z.string().email().max(254),
  name: z.string().trim().max(120).optional(),
  allowed_domain_ids: z.array(z.string()).optional(),
})

const updateUserSchema = z.object({
  user_id: z.string().min(1),
  status: z.enum(['approved', 'pending', 'rejected']).optional(),
  role: z.enum(['admin', 'user']).optional(),
  allowed_domain_ids: z.array(z.string()).optional(),
})

export const Route = createFileRoute('/api/admin/users')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          await requireAdmin(request)
          const env = getEnv()

          const users = await env.DB.prepare(
            `SELECT u.*,
                    (SELECT COUNT(*) FROM aliases a WHERE a.user_id = u.id AND a.burned_at IS NULL AND a.expires_at > ?) AS alias_count
             FROM users u
             ORDER BY CASE u.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, u.created_at DESC`,
          )
            .bind(Date.now())
            .all<UserRecord & { alias_count: number }>()

          const assignments = await env.DB.prepare(
            'SELECT user_id, domain_id FROM user_domains',
          ).all<{ user_id: string; domain_id: string }>()

          const map = new Map<string, string[]>()
          for (const row of assignments.results) {
            const list = map.get(row.user_id) ?? []
            list.push(row.domain_id)
            map.set(row.user_id, list)
          }

          const result: AdminUserView[] = users.results.map((u) => ({
            ...u,
            allowed_domain_ids: map.get(u.id) ?? [],
          }))

          return Response.json({ users: result })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to load users' }, { status: 500 })
        }
      },

      // Pre-approve a Gmail user even before they sign up
      POST: async ({ request }) => {
        try {
          await requireAdmin(request)
          const env = getEnv()
          const body = await request.json()
          const parsed = preApproveSchema.safeParse(body)
          if (!parsed.success) {
            return Response.json({ error: 'Enter a valid Gmail address.' }, { status: 400 })
          }

          const email = parsed.data.email.trim().toLowerCase()
          const now = Date.now()
          const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
            .bind(email)
            .first<{ id: string }>()

          let userId: string
          if (existing) {
            userId = existing.id
            await env.DB.prepare(
              'UPDATE users SET status = ?, name = COALESCE(?, name), updated_at = ? WHERE id = ?',
            )
              .bind('approved', parsed.data.name ?? null, now, userId)
              .run()
          } else {
            userId = generateId('usr')
            await env.DB.prepare(
              `INSERT INTO users (id, email, name, role, status, forwarding_email, forwarding_verified, created_at, updated_at)
               VALUES (?, ?, ?, 'user', 'approved', ?, 0, ?, ?)`,
            )
              .bind(userId, email, parsed.data.name ?? null, email, now, now)
              .run()
          }

          if (parsed.data.allowed_domain_ids) {
            await env.DB.prepare('DELETE FROM user_domains WHERE user_id = ?')
              .bind(userId)
              .run()
            for (const domainId of parsed.data.allowed_domain_ids) {
              await env.DB.prepare(
                'INSERT OR IGNORE INTO user_domains (user_id, domain_id) VALUES (?, ?)',
              )
                .bind(userId, domainId)
                .run()
            }
          }

          return Response.json({ ok: true, user_id: userId }, { status: 201 })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to pre-approve user' }, { status: 500 })
        }
      },

      // Approve/reject or update domain permissions
      PATCH: async ({ request }) => {
        try {
          const admin = await requireAdmin(request)
          const env = getEnv()
          const body = await request.json()
          const parsed = updateUserSchema.safeParse(body)
          if (!parsed.success) {
            return Response.json({ error: 'Invalid user update.' }, { status: 400 })
          }

          const { user_id, status, role, allowed_domain_ids } = parsed.data
          if (user_id === admin.id && (status === 'rejected' || role === 'user')) {
            return Response.json({ error: 'Cannot demote or reject yourself.' }, { status: 400 })
          }

          if (status) {
            await env.DB.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?')
              .bind(status, Date.now(), user_id)
              .run()
          }
          if (role) {
            await env.DB.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
              .bind(role, Date.now(), user_id)
              .run()
          }
          if (allowed_domain_ids) {
            await env.DB.prepare('DELETE FROM user_domains WHERE user_id = ?')
              .bind(user_id)
              .run()
            for (const domainId of allowed_domain_ids) {
              await env.DB.prepare(
                'INSERT OR IGNORE INTO user_domains (user_id, domain_id) VALUES (?, ?)',
              )
                .bind(user_id, domainId)
                .run()
            }
          }

          return Response.json({ ok: true })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to update user' }, { status: 500 })
        }
      },
    },
  },
})
