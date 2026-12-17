import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import { requireApprovedUser } from '@/lib/auth'
import type { MessageSummary } from '@/lib/types'

export const Route = createFileRoute('/api/aliases/$aliasId/messages')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()

          const alias = await env.DB.prepare(
            'SELECT id FROM aliases WHERE id = ? AND user_id = ? AND burned_at IS NULL LIMIT 1',
          )
            .bind(params.aliasId, user.id)
            .first<{ id: string }>()

          if (!alias) {
            return Response.json({ error: 'Alias not found' }, { status: 404 })
          }

          const rows = await env.DB.prepare(
            `SELECT id, alias_id, from_address, from_name, to_address, subject, snippet,
                    otp_code, is_read, forwarded, size_bytes, has_attachments, received_at
             FROM messages
             WHERE alias_id = ?
             ORDER BY received_at DESC
             LIMIT 100`,
          )
            .bind(alias.id)
            .all<MessageSummary>()

          return Response.json({ messages: rows.results })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to load messages' }, { status: 500 })
        }
      },
    },
  },
})
