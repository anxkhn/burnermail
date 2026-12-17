import { env as cfEnv } from 'cloudflare:workers'

export interface AppEnv {
  DB: D1Database
  ATTACHMENTS: R2Bucket
  APP_URL: string
  ADMIN_EMAIL: string
  CF_ACCOUNT_ID: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  SESSION_SECRET?: string
  CF_API_TOKEN?: string
}

export function getEnv(): AppEnv {
  return cfEnv as unknown as AppEnv
}
