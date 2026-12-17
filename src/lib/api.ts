import type {
  AdminUserView,
  AliasRecord,
  DomainRecord,
  MessageDetail,
  MessageSummary,
  UserRecord,
} from './types'
import type { ExpiryPresetId } from './constants'
import { getVisitorFingerprint } from './fingerprint'

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const visitorId = typeof window !== 'undefined' ? await getVisitorFingerprint() : ''

  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(visitorId ? { 'X-Visitor-Id': visitorId } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export const api = {
  getMe: () => apiFetch<{ user: UserRecord | null; domains: DomainRecord[] }>('/api/auth/me'),
  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  listAliases: () => apiFetch<{ aliases: AliasRecord[] }>('/api/aliases'),
  createAlias: (payload: {
    domain_id: string
    expiry: ExpiryPresetId
    forward_enabled: boolean
    custom_local_part?: string
    label?: string
  }) => apiFetch<{ alias: AliasRecord }>('/api/aliases', { method: 'POST', body: JSON.stringify(payload) }),

  updateAlias: (
    aliasId: string,
    payload: {
      forward_enabled?: boolean
      label?: string | null
      extend_preset?: ExpiryPresetId
    },
  ) =>
    apiFetch<{ alias: AliasRecord }>(`/api/aliases/${aliasId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  burnAlias: (aliasId: string) =>
    apiFetch<{ ok: boolean }>(`/api/aliases/${aliasId}`, { method: 'DELETE' }),

  listMessages: (aliasId: string) =>
    apiFetch<{ messages: MessageSummary[] }>(`/api/aliases/${aliasId}/messages`),

  getMessage: (messageId: string) =>
    apiFetch<{ message: MessageDetail }>(`/api/messages/${messageId}`),

  deleteMessage: (messageId: string) =>
    apiFetch<{ ok: boolean }>(`/api/messages/${messageId}`, { method: 'DELETE' }),

  checkForwardingStatus: () =>
    apiFetch<{
      forwarding_email: string | null
      forwarding_verified: boolean
      cf_address_id?: string | null
    }>('/api/forwarding'),

  saveForwardingEmail: (forwarding_email: string) =>
    apiFetch<{
      forwarding_email: string
      forwarding_verified: boolean
      cf_address_id: string
      message: string
    }>('/api/forwarding', {
      method: 'POST',
      body: JSON.stringify({ forwarding_email }),
    }),

  adminListUsers: () => apiFetch<{ users: AdminUserView[] }>('/api/admin/users'),
  adminPreApproveUser: (payload: {
    email: string
    name?: string
    allowed_domain_ids?: string[]
  }) =>
    apiFetch<{ ok: boolean; user_id: string }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateUser: (payload: {
    user_id: string
    status?: 'approved' | 'pending' | 'rejected'
    role?: 'admin' | 'user'
    allowed_domain_ids?: string[]
  }) =>
    apiFetch<{ ok: boolean }>('/api/admin/users', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminListDomains: () => apiFetch<{ domains: DomainRecord[] }>('/api/admin/domains'),
  adminSyncDomains: () =>
    apiFetch<{ domains: DomainRecord[]; added: number; updated: number }>('/api/admin/domains', {
      method: 'POST',
    }),
  adminUpdateDomain: (payload: {
    domain_id: string
    enabled?: boolean
    fallback_forward_to?: string | null
    wire_worker?: boolean
  }) =>
    apiFetch<{ domain: DomainRecord }>('/api/admin/domains', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
}
