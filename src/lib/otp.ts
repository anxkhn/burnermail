// Smart OTP / verification code extraction from email subject + body

const CONTEXT_PATTERNS: RegExp[] = [
  // "verification code is 482910" / "OTP: 739284" / "code: 123-456"
  /(?:verification|verify|security|login|sign[- ]?in|confirmation|confirm|auth(?:entication)?|one[- ]?time|otp|passcode|pin|access)\s*(?:code|pin|number|token)?\s*(?:is|:|=|-|\s){1,4}\b([0-9]{3}[- ]?[0-9]{3}|[0-9]{4,8})\b/i,
  // "482910 is your verification code"
  /\b([0-9]{3}[- ]?[0-9]{3}|[0-9]{4,8})\b\s+(?:is\s+your|is\s+the)\s+(?:verification|security|login|sign[- ]?in|confirmation|one[- ]?time|otp|passcode|pin|access)\s*(?:code|pin|number)?/i,
  // "Enter code 482910" / "Use code: 482910"
  /(?:enter|use|input|type)\s+(?:this\s+|the\s+)?(?:code|otp|pin|passcode)\s*(?:is|:|=)?\s*\b([0-9]{3}[- ]?[0-9]{3}|[0-9]{4,8})\b/i,
  // Standalone 6-digit code on its own line when email mentions verify/code/otp
  /^\s*([0-9]{6})\s*$/m,
]

const OTP_HINT_RE = /\b(otp|code|verify|verification|passcode|pin|confirm|sign[- ]?in|login|2fa|mfa)\b/i

function isLikelyFalsePositive(digits: string): boolean {
  // Years like 2024, 2025, 2026, 2027
  if (digits.length === 4) {
    const n = Number(digits)
    if (n >= 1900 && n <= 2099) return true
  }
  // All same digit (e.g. 000000) unless actually rare; skip 0000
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
