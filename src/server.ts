import handler from '@tanstack/react-start/server-entry'
import type { AppEnv } from '@/env'
import { handleInboundEmail } from '@/server/email-handler'
import { handleScheduledCleanup } from '@/server/cron-handler'

export default {
  async fetch(request: Request, _env: AppEnv, _ctx: ExecutionContext): Promise<Response> {
    return handler.fetch(request)
  },

  async email(message: ForwardableEmailMessage, env: AppEnv, ctx: ExecutionContext): Promise<void> {
    await handleInboundEmail(message, env, ctx)
  },

  async scheduled(controller: ScheduledController, env: AppEnv, ctx: ExecutionContext): Promise<void> {
    await handleScheduledCleanup(controller, env, ctx)
  },
}
