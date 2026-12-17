import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import { requireApprovedUser } from '@/lib/auth'
import type { AttachmentRecord, MessageDetail } from '@/lib/types'

interface MessageWithOwner extends Omit<MessageDetail, 'attachments'> {
  owner_id: string
}

export const Route = createFileRoute('/api/messages/$messageId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()

          const msg = await env.DB.prepare(
            `SELECT m.*, a.user_id AS owner_id
             FROM messages m
             JOIN aliases a ON a.id = m.alias_id
             WHERE m.id = ?
             LIMIT 1`,
          )
            .bind(params.messageId)
            .first<MessageWithOwner>()

          if (!msg || (msg.owner_id !== user.id && user.role !== 'admin')) {
            return Response.json({ error: 'Message not found' }, { status: 404 })
          }

          if (msg.is_read === 0) {
            await env.DB.prepare('UPDATE messages SET is_read = 1 WHERE id = ?')
              .bind(msg.id)
              .run()
            msg.is_read = 1
          }

          const atts = await env.DB.prepare(
            'SELECT * FROM attachments WHERE message_id = ? ORDER BY created_at ASC',
          )
            .bind(msg.id)
            .all<AttachmentRecord>()

          const { owner_id: _omit, ...detail } = msg
          return Response.json({
            message: {
              ...detail,
              attachments: atts.results,
            } satisfies MessageDetail,
          })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to load message' }, { status: 500 })
        }
      },

      DELETE: async ({ request, params }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()

          const msg = await env.DB.prepare(
            `SELECT m.id, m.alias_id, a.user_id AS owner_id
             FROM messages m
             JOIN aliases a ON a.id = m.alias_id
             WHERE m.id = ?
             LIMIT 1`,
          )
            .bind(params.messageId)
            .first<{ id: string; alias_id: string; owner_id: string }>()

          if (!msg || (msg.owner_id !== user.id && user.role !== 'admin')) {
            return Response.json({ error: 'Message not found' }, { status: 404 })
          }

          const atts = await env.DB.prepare(
            'SELECT r2_key FROM attachments WHERE message_id = ?',
          )
            .bind(msg.id)
            .all<{ r2_key: string }>()

          if (atts.results.length > 0) {
            await env.ATTACHMENTS.delete(atts.results.map((r) => r.r2_key))
          }

          await env.DB.prepare('DELETE FROM messages WHERE id = ?').bind(msg.id).run()
          await env.DB.prepare(
            'UPDATE aliases SET message_count = MAX(0, message_count - 1) WHERE id = ?',
          )
            .bind(msg.alias_id)
            .run()

          return Response.json({ ok: true })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to delete message' }, { status: 500 })
        }
      },
    },
  },
})
