// Smart OTP / verification code & magic link extraction from email subject + body

const CONTEXT_PATTERNS: RegExp[] = [
  /(?:verification|verify|security|login|sign[- ]?in|confirmation|confirm|auth(?:entication)?|one[- ]?time|otp|passcode|pin|access)\s*(?:code|pin|number|token)?\s*(?:is|:|=|-|\s){1,4}\b([0-9]{3}[- ]?[0-9]{3}|[0-9]{4,8})\b/i,
  /\b([0-9]{3}[- ]?[0-9]{3}|[0-9]{4,8})\b\s+(?:is\s+your|is\s+the)\s+(?:verification|security|login|sign[- ]?in|confirmation|one[- ]?time|otp|passcode|pin|access)\s*(?:code|pin|number)?/i,
  /(?:enter|use|input|type)\s+(?:this\s+|the\s+)?(?:code|otp|pin|passcode)\s*(?:is|:|=)?\s*\b([0-9]{3}[- ]?[0-9]{3}|[0-9]{4,8})\b/i,
  /^\s*([0-9]{6})\s*$/m,
]

const OTP_HINT_RE = /\b(otp|code|verify|verification|passcode|pin|confirm|sign[- ]?in|login|2fa|mfa)\b/i

function isLikelyFalsePositive(digits: string): boolean {
  if (digits.length === 4) {
    const n = Number(digits)
    if (n >= 1900 && n <= 2099) return true
  }
  if (digits === '0000') return true
  return false
}

export function extractOtpCode(subject: string, textBody: string): string | null {
  const combined = `${subject}\n${textBody.slice(0, 4000)}`
  if (!OTP_HINT_RE.test(combined)) return null

  for (const re of CONTEXT_PATTERNS) {
    const match = combined.match(re)
    if (match?.[1]) {
      const normalized = match[1].replace(/[-\s]/g, '')
      if (normalized.length >= 4 && normalized.length <= 8 && !isLikelyFalsePositive(normalized)) {
        return normalized
      }
    }
  }
  return null
}

const VERIFY_URL_HINT_RE =
  /(verify|confirm|activate|magic|login|signin|sign-in|auth|token|validate|callback|email-confirm|accept[-_]?invite)/i
const EXCLUDE_URL_RE =
  /(unsubscribe|privacy|terms|help\.|support\.|twitter\.com|x\.com|facebook\.com|linkedin\.com|instagram\.com|\.png|\.jpg|\.jpeg|\.gif|\.svg|\.css)/i

export function extractVerificationLink(textBody: string | null, htmlBody: string | null): string | null {
  const urls = new Set<string>()
  const urlRe = /https?:\/\/[^\s"'<>)\]]+/gi

  if (htmlBody) {
    const hrefRe = /href=["'](https?:\/\/[^"']+)["']/gi
    let m: RegExpExecArray | null
    while ((m = hrefRe.exec(htmlBody)) !== null) {
      urls.add(m[1].replace(/&amp;/g, '&'))
    }
  }
  if (textBody) {
    let m: RegExpExecArray | null
    while ((m = urlRe.exec(textBody)) !== null) {
      urls.add(m[0].replace(/[.,;!?]+$/, ''))
    }
  }

  for (const raw of urls) {
    if (raw.length > 1000) continue
    if (EXCLUDE_URL_RE.test(raw)) continue
    if (VERIFY_URL_HINT_RE.test(raw)) {
      try {
        const parsed = new URL(raw)
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.toString()
        }
      } catch {
        // Ignore malformed URLs
      }
    }
  }
  return null
}
