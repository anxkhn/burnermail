import { useEffect, useState } from 'react'
import FingerprintJS from '@fingerprintjs/fingerprintjs'

const STORAGE_KEY = 'burnermail:visitor_id'

let memoryVisitorId = ''
let fpPromise: Promise<string> | null = null

export async function getVisitorFingerprint(): Promise<string> {
  if (typeof window === 'undefined') return ''
  if (memoryVisitorId) return memoryVisitorId

  try {
    const cached = window.localStorage.getItem(STORAGE_KEY)
    if (cached && cached.length >= 8) {
      memoryVisitorId = cached
      return cached
    }
  } catch {
    // Incognito or restricted storage falls back to in-memory fingerprint
  }

  if (!fpPromise) {
    fpPromise = FingerprintJS.load()
      .then((fp) => fp.get())
      .then((result) => {
        memoryVisitorId = result.visitorId
        try {
          window.localStorage.setItem(STORAGE_KEY, result.visitorId)
        } catch {
          // Ignore storage restrictions; memoryVisitorId stays active
        }
        return result.visitorId
      })
      .catch(() => '')
  }

  return fpPromise
}

export function useVisitorFingerprint(): string {
  const [visitorId, setVisitorId] = useState<string>(() => {
    if (memoryVisitorId) return memoryVisitorId
    if (typeof window === 'undefined') return ''
    try {
      return window.localStorage.getItem(STORAGE_KEY) || ''
    } catch {
      return ''
    }
  })

  useEffect(() => {
    let active = true
    void getVisitorFingerprint().then((id) => {
      if (active && id) setVisitorId(id)
    })
    return () => {
      active = false
    }
  }, [])

  return visitorId
}
