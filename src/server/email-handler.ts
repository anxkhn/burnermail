import PostalMime from 'postal-mime'
import type { AppEnv } from '@/env'
import { extractOtpCode } from '@/lib/otp'
import { generateId } from '@/lib/auth'

interface AliasWithOwner {
  id: string
  user_id: string
  address: string
  forward_enabled: number
  expires_at: number
  burned_at: number | null
  user_status: 'approved' | 'pending' | 'rejected'
  forwarding_email: string | null
  forwarding_verified: number
}

const MAX_RAW_EMAIL_BYTES = 10 * 1024 * 1024 // 10 MiB safety cap
const MAX_BODY_CHARS = 256 * 1024 // 256 KB per body field to stay well under D1 row limits

function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function toArrayBuffer(content: string | Uint8Array | ArrayBuffer): ArrayBuffer {
  if (typeof content === 'string') {
    return new TextEncoder().encode(content).buffer as ArrayBuffer
  }
  if (content instanceof ArrayBuffer) return content
  return content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) as ArrayBuffer
}

export async function handleInboundEmail(
  message: ForwardableEmailMessage,
  env: AppEnv,
  _ctx: ExecutionContext,
): Promise<void> {
  const toAddress = message.to.trim().toLowerCase()
  const now = Date.now()

  // 1. Check if recipient matches a generated BurnerMail alias
  const alias = await env.DB.prepare(
    `SELECT a.id, a.user_id, a.address, a.forward_enabled, a.expires_at, a.burned_at,
            u.status AS user_status, u.forwarding_email, u.forwarding_verified
     FROM aliases a
     JOIN users u ON u.id = a.user_id
     WHERE a.address = ?
     LIMIT 1`,
  )
    .bind(toAddress)
    .first<AliasWithOwner>()

  if (alias) {
    // Reject mail sent to expired/burned temp aliases or unapproved accounts
    if (alias.burned_at !== null || alias.expires_at <= now || alias.user_status !== 'approved') {
      message.setReject('This temporary email address is no longer active.')
      return
    }

    if (message.rawSize && message.rawSize > MAX_RAW_EMAIL_BYTES) {
      message.setReject('Message exceeds maximum supported size (10 MB).')
      return
    }

    // Parse raw MIME stream
    const rawBuffer = await new Response(message.raw).arrayBuffer()
    const parser = new PostalMime()
    const parsed = await parser.parse(rawBuffer)

    const subject = (parsed.subject || message.headers.get('subject') || '(No subject)')
      .trim()
      .slice(0, 500)
    const fromAddress = parsed.from?.address || message.from || 'unknown@sender'
    const fromName = parsed.from?.name || null
    const rawText = parsed.text || (parsed.html ? stripHtmlToText(parsed.html) : '')
    const textBody = rawText.slice(0, MAX_BODY_CHARS)
    const htmlBody = parsed.html ? parsed.html.slice(0, MAX_BODY_CHARS) : null
    const snippet = textBody.replace(/\s+/g, ' ').trim().slice(0, 180)
    const otpCode = extractOtpCode(subject, textBody)

    const importantHeaders: Record<string, string> = {}
    for (const key of ['date', 'message-id', 'reply-to', 'return-path', 'authentication-results']) {
      const val = message.headers.get(key)
      if (val) importantHeaders[key] = val
    }

    const messageId = generateId('msg')
    const attachments = (parsed.attachments ?? []).filter((att) => !att.related || att.filename)
    const hasAttachments = attachments.length > 0 ? 1 : 0

    // Save message + attachments FIRST so a DB failure never triggers duplicate forwarding retries
    await env.DB.prepare(
      `INSERT INTO messages (
         id, alias_id, from_address, from_name, to_address, subject,
         snippet, text_body, html_body, otp_code, headers_json,
         is_read, forwarded, size_bytes, has_attachments, received_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
    )
      .bind(
        messageId,
        alias.id,
        fromAddress,
        fromName,
        toAddress,
        subject,
        snippet,
        textBody || null,
        htmlBody,
        otpCode,
        JSON.stringify(importantHeaders),
        message.rawSize || rawBuffer.byteLength,
        hasAttachments,
        now,
      )
      .run()

    // Store attachments in R2
    for (let i = 0; i < attachments.length; i++) {
      const att = attachments[i]
      const attId = generateId('att')
      const safeName = (att.filename || `attachment-${i + 1}`).replace(/[^\w.\-() ]+/g, '_')
      const r2Key = `attachments/${alias.id}/${messageId}/${attId}-${safeName}`
      const contentType = att.mimeType || 'application/octet-stream'
      const buf = toArrayBuffer(att.content)

      try {
        await env.ATTACHMENTS.put(r2Key, buf, {
          httpMetadata: {
            contentType,
            contentDisposition: `attachment; filename="${safeName}"`,
          },
        })

        await env.DB.prepare(
          `INSERT INTO attachments (id, message_id, filename, content_type, size_bytes, r2_key, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(attId, messageId, safeName, contentType, buf.byteLength, r2Key, now)
          .run()
      } catch (err) {
        console.error('Attachment storage failed:', err)
      }
    }

    await env.DB.prepare(
      `UPDATE aliases
       SET message_count = message_count + 1,
           last_message_at = ?
       WHERE id = ?`,
    )
      .bind(now, alias.id)
      .run()

    // Forward if enabled on alias AND user's destination is verified on Cloudflare
    if (
      alias.forward_enabled === 1 &&
      alias.forwarding_verified === 1 &&
      alias.forwarding_email
    ) {
      try {
        await message.forward(alias.forwarding_email)
        await env.DB.prepare('UPDATE messages SET forwarded = 1 WHERE id = ?')
          .bind(messageId)
          .run()
      } catch (err) {
        console.error('Forwarding failed (UI copy saved):', err)
      }
    }

    return
  }

  // 2. Not a BurnerMail alias: preserve existing domain catch-all forwarding
  const domainPart = toAddress.split('@')[1]
  if (domainPart) {
    const domain = await env.DB.prepare(
      'SELECT fallback_forward_to FROM domains WHERE domain = ? LIMIT 1',
    )
      .bind(domainPart)
      .first<{ fallback_forward_to: string | null }>()

    if (domain?.fallback_forward_to) {
      try {
        await message.forward(domain.fallback_forward_to)
        return
      } catch (err) {
        console.error('Fallback catch-all forward failed:', err)
        message.setReject('Unable to deliver to fallback destination.')
        return
      }
    }
  }

  message.setReject('Address does not exist.')
}
