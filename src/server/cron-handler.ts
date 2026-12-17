import type { AppEnv } from '@/env'

export async function handleScheduledCleanup(
  _controller: ScheduledController,
  env: AppEnv,
  _ctx: ExecutionContext,
): Promise<void> {
  const now = Date.now()

  // 1. Delete expired sessions
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run()

  // 2. Delete R2 attachments in batches of 500 before deleting message rows so nothing is orphaned
  while (true) {
    const batch = await env.DB.prepare(
      `SELECT att.id, att.r2_key
       FROM attachments att
       JOIN messages m ON m.id = att.message_id
       JOIN aliases a ON a.id = m.alias_id
       WHERE a.expires_at <= ? OR a.burned_at IS NOT NULL
       LIMIT 500`,
    )
      .bind(now)
      .all<{ id: string; r2_key: string }>()

    if (batch.results.length === 0) break

    await env.ATTACHMENTS.delete(batch.results.map((r) => r.r2_key))

    // Delete just this batch of attachment rows
    const placeholders = batch.results.map(() => '?').join(',')
    await env.DB.prepare(`DELETE FROM attachments WHERE id IN (${placeholders})`)
      .bind(...batch.results.map((r) => r.id))
      .run()

    if (batch.results.length < 500) break
  }

  // 3. Delete messages for expired or burned aliases (alias tombstones are kept permanently
  //    so retired addresses are never reissued or leaked to the catch-all inbox)
  await env.DB.prepare(
    `DELETE FROM messages
     WHERE alias_id IN (
       SELECT id FROM aliases WHERE expires_at <= ? OR burned_at IS NOT NULL
     )`,
  )
    .bind(now)
    .run()
}
