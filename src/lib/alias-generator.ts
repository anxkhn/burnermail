import { fakerEN } from '@faker-js/faker'
import { RESERVED_LOCAL_PARTS } from './constants'

function slugifyNamePart(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
}

/**
 * Generates realistic human-like local parts using Faker (e.g. "nora.holloway", "marcus.reed").
 * Avoids gibberish strings and avoids numbers unless needed as a fallback on repeated collisions.
 */
export function generateRealisticLocalPart(
  existingBlocked: Set<string> = new Set(),
  attempt = 0,
): string {
  for (let i = 0; i < 20; i++) {
    const first = slugifyNamePart(fakerEN.person.firstName())
    const last = slugifyNamePart(fakerEN.person.lastName())
    if (first.length < 2 || last.length < 2) continue

    const separators = ['.', '.', '.', '_', ''] as const
    const sep = separators[Math.floor(Math.random() * separators.length)]

    let candidate = `${first}${sep}${last}`
    if (attempt > 3) {
      const middle = slugifyNamePart(fakerEN.person.middleName()).slice(0, 1)
      if (middle) candidate = `${first}.${middle}.${last}`
    }

    if (
      candidate.length >= 5 &&
      candidate.length <= 32 &&
      !RESERVED_LOCAL_PARTS.has(candidate) &&
      !existingBlocked.has(candidate)
    ) {
      return candidate
    }
  }

  // Last-resort fallback: first.last + subtle 2-char middle word
  const first = slugifyNamePart(fakerEN.person.firstName()) || 'alex'
  const last = slugifyNamePart(fakerEN.person.lastName()) || 'morgan'
  const mid = slugifyNamePart(fakerEN.word.adjective()).slice(0, 4) || 'mail'
  return `${first}.${mid}.${last}`
}
