import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { getEnv } from '@/env'
import { requireApprovedUser } from '@/lib/auth'
import {
  createOrGetDestinationAddress,
  listDestinationAddresses,
} from '@/lib/cf-api'

const updateForwardingSchema = z.object({
  forwarding_email: z.string().email().max(254),
})

function isOwnOrPlusTaggedEmail(loginEmail: string, candidate: string): boolean {
  const [loginLocal, loginDomain] = loginEmail.toLowerCase().split('@')
  const [candLocal, candDomain] = candidate.toLowerCase().split('@')
  if (!loginLocal || !loginDomain || !candLocal || !candDomain) return false
  if (loginDomain !== candDomain) return false
  const loginBase = loginLocal.split('+')[0]
  const candBase = candLocal.split('+')[0]
  return loginBase === candBase
}

export const Route = createFileRoute('/api/forwarding/')({
  server: {
    handlers: {
      // Refresh verification status from Cloudflare Email Routing
      GET: async ({ request }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()

          if (!user.forwarding_email) {
            return Response.json({
              forwarding_email: null,
              forwarding_verified: false,
            })
          }

          const addrs = await listDestinationAddresses(env)
          const match = addrs.find(
            (a) => a.email.toLowerCase() === user.forwarding_email!.toLowerCase(),
          )
          const isVerified = Boolean(match && (match.verified || match.status === 'verified'))

          await env.DB.prepare(
            `UPDATE users
             SET forwarding_verified = ?,
                 cf_address_id = COALESCE(?, cf_address_id),
                 updated_at = ?
             WHERE id = ?`,
          )
            .bind(isVerified ? 1 : 0, match?.id ?? null, Date.now(), user.id)
            .run()

          return Response.json({
            forwarding_email: user.forwarding_email,
            forwarding_verified: isVerified,
            cf_address_id: match?.id ?? user.cf_address_id,
          })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to check verification status' },
            { status: 500 },
          )
        }
      },

      // Save forwarding destination and trigger Cloudflare consent email
      POST: async ({ request }) => {
        try {
          const user = await requireApprovedUser(request)
          const env = getEnv()
          const body = await request.json()
          const parsed = updateForwardingSchema.safeParse(body)
          if (!parsed.success) {
            return Response.json({ error: 'Please enter a valid email address.' }, { status: 400 })
          }

          const targetEmail = parsed.data.forwarding_email.trim().toLowerCase()
          if (user.role !== 'admin' && !isOwnOrPlusTaggedEmail(user.email, targetEmail)) {
            return Response.json(
              {
                error:
                  'Forwarding destination must be your Google login email or a +tag variant of it.',
              },
              { status: 403 },
            )
          }
          const cfAddr = await createOrGetDestinationAddress(env, targetEmail)
          const isVerified = Boolean(cfAddr.verified || cfAddr.status === 'verified')

          await env.DB.prepare(
            `UPDATE users
             SET forwarding_email = ?,
                 forwarding_verified = ?,
                 cf_address_id = ?,
                 updated_at = ?
             WHERE id = ?`,
          )
            .bind(targetEmail, isVerified ? 1 : 0, cfAddr.id, Date.now(), user.id)
            .run()

          return Response.json({
            forwarding_email: targetEmail,
            forwarding_verified: isVerified,
            cf_address_id: cfAddr.id,
            message: isVerified
              ? 'This address is already verified on Cloudflare and ready for forwarding.'
              : 'Cloudflare sent a verification link to this address. Click it, then click Check status.',
          })
        } catch (err) {
          if (err instanceof Response) return err
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to configure forwarding' },
            { status: 500 },
          )
        }
      },
    },
  },
})
