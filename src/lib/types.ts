export interface UserRecord {
  id: string
  email: string
  name: string | null
  avatar_url: string | null
  role: 'admin' | 'user'
  status: 'approved' | 'pending' | 'rejected'
  forwarding_email: string | null
  forwarding_verified: number
  cf_address_id: string | null
  created_at: number
  updated_at: number
}

export interface DomainRecord {
  id: string
  zone_id: string
  domain: string
  enabled: number
  fallback_forward_to: string | null
  status: 'active' | 'pending'
  created_at: number
  updated_at: number
}

export interface AliasRecord {
  id: string
  user_id: string
  domain_id: string
  domain: string
  local_part: string
  address: string
  label: string | null
  forward_enabled: number
  expires_at: number
  burned_at: number | null
  message_count: number
  unread_count?: number
  last_message_at: number | null
  created_at: number
}

export interface MessageSummary {
  id: string
  alias_id: string
  from_address: string
  from_name: string | null
  to_address: string
  subject: string
  snippet: string | null
  otp_code: string | null
  is_read: number
  forwarded: number
  size_bytes: number
  has_attachments: number
  received_at: number
}

export interface AttachmentRecord {
  id: string
  message_id: string
  filename: string
  content_type: string
  size_bytes: number
  r2_key: string
  created_at: number
}

export interface MessageDetail extends MessageSummary {
  text_body: string | null
  html_body: string | null
  headers_json: string | null
  attachments: AttachmentRecord[]
}

export interface AdminUserView extends UserRecord {
  allowed_domain_ids: string[]
  alias_count: number
}
