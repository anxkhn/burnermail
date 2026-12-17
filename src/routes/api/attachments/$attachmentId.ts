import { createFileRoute } from '@tanstack/react-router'
import { getEnv } from '@/env'
import { requireApprovedUser } from '@/lib/auth'

interface AttachmentWithOwner {
  id: string
  filename: string
  content_type: string
  size_bytes: number
  r2_key: string
  owner_id: string
}

export const Route = createFileRoute('/api/attachments/$attachmentId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()

          const att = await env.DB.prepare(
            `SELECT att.*, a.user_id AS owner_id
             FROM attachments att
             JOIN messages m ON m.id = att.message_id
             JOIN aliases a ON a.id = m.alias_id
             WHERE att.id = ?
             LIMIT 1`,
          )
            .bind(params.attachmentId)
            .first<AttachmentWithOwner>()

          if (!att || (att.owner_id !== user.id && user.role !== 'admin')) {
            return Response.json({ error: 'Attachment not found' }, { status: 404 })
          }

          const obj = await env.ATTACHMENTS.get(att.r2_key)
          if (!obj) {
            return Response.json({ error: 'Attachment file expired or missing' }, { status: 404 })
          }

          const headers = new Headers()
          headers.set('Content-Type', att.content_type || 'application/octet-stream')
          headers.set(
            'Content-Disposition',
            `attachment; filename="${att.filename.replace(/"/g, '')}"`,
          )
          headers.set('X-Content-Type-Options', 'nosniff')
          headers.set('Content-Security-Policy', 'sandbox')
          return new Response(obj.body, { headers })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json({ error: 'Failed to download attachment' }, { status: 500 })
        }
      },
    },
  },
})
