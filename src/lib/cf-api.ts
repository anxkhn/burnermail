import type { AppEnv } from '@/env'

const CF_API_BASE = 'https://api.cloudflare.com/client/v4'

interface CfApiResponse<T> {
  success: boolean
  errors: Array<{ code: number; message: string }>
  result: T
}

export interface CfDestinationAddress {
  id: string
  email: string
  verified: string | null
  status?: string
  created: string
}

export interface CfZone {
  id: string
  name: string
  status: string
}

export interface CfRoutingRule {
  id: string
  name?: string
  enabled: boolean
  matchers: Array<{ type: string; field?: string; value?: string }>
  actions: Array<{ type: string; value?: string[] }>
}

async function cfFetch<T>(env: AppEnv, path: string, init?: RequestInit): Promise<T> {
  if (!env.CF_API_TOKEN) {
    throw new Error('CF_API_TOKEN secret is not configured on the Worker yet.')
  }
  const res = await fetch(`${CF_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.CF_API_TOKEN}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  const data = (await res.json()) as CfApiResponse<T>
  if (!res.ok || !data.success) {
    const msg = data.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`
    throw new Error(`Cloudflare API error: ${msg}`)
  }
  return data.result
}

export async function listDestinationAddresses(env: AppEnv): Promise<CfDestinationAddress[]> {
  const all: CfDestinationAddress[] = []
  for (let page = 1; page <= 10; page++) {
    const batch = await cfFetch<CfDestinationAddress[]>(
      env,
      `/accounts/${env.CF_ACCOUNT_ID}/email/routing/addresses?per_page=50&page=${page}`,
    )
    all.push(...batch)
    if (batch.length < 50) break
  }
  return all
}

export async function createOrGetDestinationAddress(
  env: AppEnv,
  email: string,
): Promise<CfDestinationAddress> {
  const normalized = email.trim().toLowerCase()
  const existing = await listDestinationAddresses(env)
  const found = existing.find((a) => a.email.toLowerCase() === normalized)
  if (found) return found

  return cfFetch<CfDestinationAddress>(
    env,
    `/accounts/${env.CF_ACCOUNT_ID}/email/routing/addresses`,
    {
      method: 'POST',
      body: JSON.stringify({ email: normalized }),
    },
  )
}

export async function listAccountZones(env: AppEnv): Promise<CfZone[]> {
  return cfFetch<CfZone[]>(
    env,
    `/zones?account.id=${encodeURIComponent(env.CF_ACCOUNT_ID)}&per_page=50`,
  )
}

export async function listZoneLiteralLocalParts(
  env: AppEnv,
  zoneId: string,
): Promise<Set<string>> {
  const result = new Set<string>()
  if (!env.CF_API_TOKEN) return result
  try {
    const rules = await cfFetch<CfRoutingRule[]>(
      env,
      `/zones/${zoneId}/email/routing/rules?per_page=50`,
    )
    for (const rule of rules) {
      for (const m of rule.matchers ?? []) {
        if (m.type === 'literal' && m.field === 'to' && m.value) {
          const local = m.value.split('@')[0]?.toLowerCase()
          if (local) result.add(local)
        }
      }
    }
  } catch {
    // Non-fatal: fall back to static reserved set
  }
  return result
}

export async function enableEmailRoutingAndCatchAllWorker(
  env: AppEnv,
  zoneId: string,
  workerName = 'burnermail',
): Promise<void> {
  // Ensure Email Routing DNS records are enabled on the zone
  try {
    await cfFetch(env, `/zones/${zoneId}/email/routing/dns`, { method: 'POST' })
  } catch {
    // Already enabled
  }
  // Point catch-all rule to our Email Worker
  await cfFetch(env, `/zones/${zoneId}/email/routing/rules/catch_all`, {
    method: 'PUT',
    body: JSON.stringify({
      name: 'BurnerMail Catch-All Worker',
      enabled: true,
      matchers: [{ type: 'all' }],
      actions: [{ type: 'worker', value: [workerName] }],
    }),
  })
}
