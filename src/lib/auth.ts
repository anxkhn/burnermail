import { getEnv, type AppEnv } from '@/env'
import type { UserRecord } from './types'

export const SESSION_COOKIE = 'bm_session'
export const OAUTH_STATE_COOKIE = 'bm_oauth_state'
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000 // 14 days

export function randomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function generateId(prefix: string): string {
  return `${prefix}_${randomHex(12)}`
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {}
  if (!cookieHeader) return out
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (k) {
      try {
        out[k] = decodeURIComponent(v)
      } catch {
        out[k] = v
      }
    }
  }
  return out
}

export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return
  const origin = request.headers.get('origin')
  if (!origin) return
  const reqOrigin = new URL(request.url).origin
  if (origin !== reqOrigin) {
    throw new Response(JSON.stringify({ error: 'Cross-origin request blocked' }), { status: 403 })
  }
}

export function buildCookie(
  name: string,
  value: string,
  opts: { maxAge?: number; secure?: boolean; httpOnly?: boolean; sameSite?: 'Lax' | 'Strict' } = {},
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/']
  if (opts.httpOnly !== false) parts.push('HttpOnly')
  if (opts.secure !== false) parts.push('Secure')
  parts.push(`SameSite=${opts.sameSite ?? 'Lax'}`)
  if (typeof opts.maxAge === 'number') parts.push(`Max-Age=${opts.maxAge}`)
  return parts.join('; ')
}

export async function createSession(env: AppEnv, userId: string): Promise<string> {
  const id = randomHex(32)
  const now = Date.now()
  const expiresAt = now + SESSION_TTL_MS
  await env.DB.prepare(
    'INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(id, userId, expiresAt, now)
    .run()
  return id
}

export async function deleteSession(env: AppEnv, sessionId: string): Promise<void> {
  await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run()
}

export async function getUserFromRequest(request: Request): Promise<UserRecord | null> {
  const env = getEnv()
  const cookies = parseCookies(request.headers.get('cookie'))
  const sid = cookies[SESSION_COOKIE]
  if (!sid) return null

  const now = Date.now()
  const row = await env.DB.prepare(
    `SELECT u.*
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ?
     LIMIT 1`,
  )
    .bind(sid, now)
    .first<UserRecord>()

  return row ?? null
}

export async function requireUser(request: Request): Promise<UserRecord> {
  assertSameOrigin(request)
  const user = await getUserFromRequest(request)
  if (!user) throw new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  return user
}

export async function requireApprovedUser(request: Request): Promise<UserRecord> {
  const user = await requireUser(request)
  if (user.status !== 'approved') {
    throw new Response(JSON.stringify({ error: 'Account pending admin approval' }), { status: 403 })
  }
  return user
}

export async function requireAdmin(request: Request): Promise<UserRecord> {
  const user = await requireApprovedUser(request)
  if (user.role !== 'admin') {
    throw new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403 })
  }
  return user
}

export function getGoogleRedirectUri(env: AppEnv, requestUrl?: string): string {
  if (requestUrl) {
    const u = new URL(requestUrl)
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') {
      return `${u.origin}/api/auth/google/callback`
    }
  }
  return `${env.APP_URL.replace(/\/$/, '')}/api/auth/google/callback`
}

export function buildGoogleAuthUrl(env: AppEnv, state: string, requestUrl?: string): string {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new Error('GOOGLE_CLIENT_ID secret is not configured.')
  }
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: getGoogleRedirectUri(env, requestUrl),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

export interface GoogleUserInfo {
  email: string
  email_verified: boolean
  name?: string
  picture?: string
}

export async function exchangeGoogleCode(
  env: AppEnv,
  code: string,
  requestUrl?: string,
): Promise<GoogleUserInfo> {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error('Google OAuth secrets are not configured.')
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: getGoogleRedirectUri(env, requestUrl),
      grant_type: 'authorization_code',
    }),
  })

  if (!tokenRes.ok) {
    const errText = await tokenRes.text()
    throw new Error(`Google token exchange failed: ${errText}`)
  }

  const tokens = (await tokenRes.json()) as { access_token?: string }
  if (!tokens.access_token) throw new Error('Missing access_token from Google.')

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })
  if (!userRes.ok) throw new Error('Failed to fetch Google user profile.')

  const profile = (await userRes.json()) as GoogleUserInfo
  if (!profile.email || !profile.email_verified) {
    throw new Error('Google account must have a verified email address.')
  }

  return profile
}

export async function upsertGoogleUser(env: AppEnv, profile: GoogleUserInfo): Promise<UserRecord> {
  const email = profile.email.trim().toLowerCase()
  const now = Date.now()
  const isAdmin = email === env.ADMIN_EMAIL.trim().toLowerCase()

  const existing = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
    .bind(email)
    .first<UserRecord>()

  if (existing) {
    const role = isAdmin ? 'admin' : existing.role
    const status = isAdmin ? 'approved' : existing.status
    await env.DB.prepare(
      `UPDATE users
       SET name = COALESCE(?, name),
           avatar_url = COALESCE(?, avatar_url),
           role = ?,
           status = ?,
           updated_at = ?
       WHERE id = ?`,
    )
      .bind(profile.name ?? null, profile.picture ?? null, role, status, now, existing.id)
      .run()

    const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(existing.id)
      .first<UserRecord>()
    return updated!
  }

  const id = generateId('usr')
  const role: 'admin' | 'user' = isAdmin ? 'admin' : 'user'
  const status: 'approved' | 'pending' = isAdmin ? 'approved' : 'pending'
  const [localPart, domainPart] = email.split('@')
  const defaultForwarding =
    isAdmin && localPart && domainPart ? `${localPart.split('+')[0]}+burner@${domainPart}` : email

  await env.DB.prepare(
    `INSERT INTO users (id, email, name, avatar_url, role, status, forwarding_email, forwarding_verified, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  )
    .bind(
      id,
      email,
      profile.name ?? null,
      profile.picture ?? null,
      role,
      status,
      defaultForwarding,
      now,
      now,
    )
    .run()

  const created = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
    .bind(id)
    .first<UserRecord>()
  return created!
}
