export const MAX_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000 // 30 days hard cap

export interface ExpiryPreset {
  id: '10m' | '1h' | '24h' | '7d' | '30d'
  label: string
  shortLabel: string
  ms: number
}

export const EXPIRY_PRESETS: readonly ExpiryPreset[] = [
  { id: '10m', label: '10 minutes', shortLabel: '10m', ms: 10 * 60 * 1000 },
  { id: '1h', label: '1 hour', shortLabel: '1h', ms: 60 * 60 * 1000 },
  { id: '24h', label: '24 hours', shortLabel: '24h', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days', shortLabel: '7d', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 days', shortLabel: '30d', ms: 30 * 24 * 60 * 60 * 1000 },
] as const

export type ExpiryPresetId = ExpiryPreset['id']

export function getExpiryMs(presetId: ExpiryPresetId): number {
  const found = EXPIRY_PRESETS.find((p) => p.id === presetId)
  return found ? found.ms : EXPIRY_PRESETS[0].ms
}

// Standard reserved local-parts plus existing personal/team literal addresses
export const RESERVED_LOCAL_PARTS = new Set<string>([
  'abuse',
  'account',
  'accounts',
  'admin',
  'administrator',
  'anas',
  'api',
  'auth',
  'billing',
  'blog',
  'careers',
  'ceo',
  'cfo',
  'contact',
  'cto',
  'dev',
  'dmarc',
  'dns',
  'docs',
  'domain',
  'founder',
  'founders',
  'ftp',
  'hanzalah',
  'hello',
  'help',
  'helpdesk',
  'hi',
  'hostmaster',
  'hr',
  'imap',
  'info',
  'investor',
  'investors',
  'jobs',
  'legal',
  'mail',
  'mailer-daemon',
  'marketing',
  'me',
  'media',
  'newsletter',
  'no-reply',
  'nobody',
  'noreply',
  'notifications',
  'ns1',
  'ns2',
  'ops',
  'owner',
  'payments',
  'pop',
  'postmaster',
  'press',
  'privacy',
  'root',
  'sales',
  'security',
  'service',
  'smtp',
  'ssl',
  'status',
  'support',
  'sysadmin',
  'system',
  'team',
  'tech',
  'temp',
  'test',
  'verify',
  'webmaster',
  'www',
])

export function isValidLocalPart(local: string): boolean {
  if (!local || local.length < 2 || local.length > 64) return false
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false
  return /^[a-z0-9][a-z0-9._-]*[a-z0-9]$/.test(local)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatTimeRemaining(expiresAt: number, now = Date.now()): string {
  const diff = expiresAt - now
  if (diff <= 0) return 'Expired'
  const secs = Math.floor(diff / 1000)
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ${secs % 60}s`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ${mins % 60}m`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}
