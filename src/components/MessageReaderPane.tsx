import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Forward,
  KeyRound,
  Link2,
  MailOpen,
  Paperclip,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { formatBytes } from '@/lib/constants'
import { copyToClipboard, formatFullTimestamp } from '@/lib/format'
import { extractVerificationLink } from '@/lib/otp'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { ScrollArea } from './ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

interface MessageReaderPaneProps {
  aliasId: string | null
  messageId: string | null
  onDeleted: () => void
  onMobileBack: () => void
}

function buildSandboxedHtml(rawHtml: string): string {
  const hasHtmlTag = /<html[\s>]/i.test(rawHtml)
  const baseTag = '<base target="_blank" rel="noopener noreferrer">'
  const baseStyle =
    '<style>html,body{margin:0;padding:20px;background:#ffffff;color:#181715;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:15px;line-height:1.6;word-wrap:break-word;}img{max-width:100%;height:auto;}a{color:#D9461E;}</style>'

  if (hasHtmlTag) {
    if (/<head[\s>]/i.test(rawHtml)) {
      return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`)
    }
    return rawHtml.replace(/<html([^>]*)>/i, `<html$1><head>${baseTag}</head>`)
  }

  return `<!doctype html><html><head><meta charset="utf-8">${baseTag}${baseStyle}</head><body>${rawHtml}</body></html>`
}

function parseEmailHeaders(headersJson: string | null | undefined): Array<[string, string]> {
  if (!headersJson) return []
  try {
    const parsed: unknown = JSON.parse(headersJson)
    if (Array.isArray(parsed)) {
      const pairs: Array<[string, string]> = []
      for (const entry of parsed) {
        if (Array.isArray(entry) && entry.length >= 2) {
          pairs.push([String(entry[0]), String(entry[1])])
        } else if (entry && typeof entry === 'object' && 'key' in entry && 'value' in entry) {
          const rec = entry as { key: unknown; value: unknown }
          pairs.push([String(rec.key), String(rec.value)])
        }
      }
      return pairs
    }
    if (parsed && typeof parsed === 'object') {
      const pairs: Array<[string, string]> = []
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (Array.isArray(v)) {
          for (const item of v) {
            pairs.push([k, String(item)])
          }
        } else if (v !== null && v !== undefined) {
          pairs.push([k, String(v)])
        }
      }
      return pairs
    }
  } catch {
    return []
  }
  return []
}

export function MessageReaderPane({
  aliasId,
  messageId,
  onDeleted,
  onMobileBack,
}: MessageReaderPaneProps) {
  const queryClient = useQueryClient()
  const [copiedOtp, setCopiedOtp] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const messageQuery = useQuery({
    queryKey: ['message', messageId],
    queryFn: () => api.getMessage(messageId!),
    enabled: Boolean(messageId),
  })

  const message = messageQuery.data?.message

  useEffect(() => {
    setCopiedOtp(false)
    setCopiedLink(false)
  }, [message?.id])

  useEffect(() => {
    if (message && aliasId) {
      queryClient.invalidateQueries({ queryKey: ['messages', aliasId] })
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
    }
  }, [message?.id, aliasId, queryClient])

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteMessage(messageId!),
    onSuccess: () => {
      if (aliasId) {
        queryClient.invalidateQueries({ queryKey: ['messages', aliasId] })
      }
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      queryClient.removeQueries({ queryKey: ['message', messageId] })
      onDeleted()
      toast.success('Message deleted')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not delete message')
    },
  })

  const srcDoc = useMemo(() => {
    if (!message?.html_body) return null
    return buildSandboxedHtml(message.html_body)
  }, [message?.html_body])

  const verificationLink = useMemo(() => {
    if (!message) return null
    return extractVerificationLink(message.text_body, message.html_body)
  }, [message?.id, message?.text_body, message?.html_body])

  const parsedHeaders = useMemo(() => {
    return parseEmailHeaders(message?.headers_json)
  }, [message?.headers_json])

  if (!messageId) {
    return (
      <section className="flex h-full flex-col items-center justify-center bg-canvas/50 px-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted">
          <MailOpen className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-ink">No message selected</h2>
        <p className="mt-1.5 max-w-[280px] text-sm leading-relaxed text-ink-secondary">
          Select a message from the inbox to read its contents, copy OTP codes, or download attachments.
        </p>
      </section>
    )
  }

  if (messageQuery.isLoading) {
    return (
      <section className="flex h-full flex-col bg-surface p-6 space-y-4">
        <div className="h-7 w-2/3 animate-pulse rounded-md bg-surface-subtle" />
        <div className="h-5 w-1/3 animate-pulse rounded-md bg-surface-subtle" />
        <div className="h-64 w-full animate-pulse rounded-xl bg-canvas" />
      </section>
    )
  }

  if (messageQuery.isError || !message) {
    return (
      <section className="flex h-full flex-col items-center justify-center bg-surface px-6 text-center">
        <p className="text-base font-semibold text-ink">Could not load this message</p>
        <p className="mt-1.5 text-sm text-ink-secondary">
          It may have been deleted or expired.
        </p>
        <Button variant="outline" size="default" onClick={onMobileBack} className="mt-4 lg:hidden">
          <ArrowLeft className="h-4 w-4" />
          Back to inbox
        </Button>
      </section>
    )
  }

  const handleCopyOtp = async () => {
    if (!message.otp_code) return
    const ok = await copyToClipboard(message.otp_code, `Copied code ${message.otp_code}`)
    if (ok) {
      setCopiedOtp(true)
      window.setTimeout(() => setCopiedOtp(false), 1800)
    }
  }

  const handleCopyLink = async () => {
    if (!verificationLink) return
    const ok = await copyToClipboard(verificationLink, 'Copied verification link')
    if (ok) {
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 1800)
    }
  }

  const hasHtml = Boolean(srcDoc)
  const hasText = Boolean(message.text_body && message.text_body.trim())

  return (
    <section className="flex h-full w-full flex-col bg-surface min-w-0">
      {message.otp_code && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ember-border bg-ember-soft px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ember text-white">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[13px] font-semibold text-ember-ink">Verification code detected</div>
              <div className="font-mono text-2xl font-bold tracking-[0.16em] text-ink tabular-nums">
                {message.otp_code}
              </div>
            </div>
          </div>

          <Button size="default" onClick={handleCopyOtp} className="shrink-0">
            {copiedOtp ? (
              <>
                <Check className="h-4 w-4" />
                Copied code
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy code
              </>
            )}
          </Button>
        </div>
      )}

      {verificationLink && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-canvas px-5 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ember-border bg-ember-soft text-ember">
              <Link2 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-ink">Verification link detected</div>
              <p
                className="truncate font-mono text-[13px] text-ink-secondary"
                title={verificationLink}
              >
                {verificationLink}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="default" onClick={handleCopyLink}>
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-success" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy link
                </>
              )}
            </Button>
            <Button asChild size="default">
              <a href={verificationLink} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                Open link
              </a>
            </Button>
          </div>
        </div>
      )}

      <header className="border-b border-border px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={onMobileBack}
              className="lg:hidden mt-0.5 shrink-0"
              aria-label="Back to inbox"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-lg font-semibold tracking-[-0.015em] text-ink leading-snug break-words">
              {message.subject || '(No subject)'}
            </h1>
          </div>

          <Button
            variant="ghost"
            size="default"
            aria-label="Delete message"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
            className="shrink-0 text-ink-secondary hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden sm:inline">{deleteMutation.isPending ? 'Deleting...' : 'Delete'}</span>
          </Button>
        </div>

        <div className="grid gap-1.5 text-sm text-ink-secondary">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0">
              <span className="text-ink-muted mr-2">From</span>
              {message.from_name && (
                <span className="font-semibold text-ink mr-1.5">{message.from_name}</span>
              )}
              <span className="font-mono text-[13px] text-ink-secondary break-all">
                &lt;{message.from_address}&gt;
              </span>
            </div>
            <span className="font-mono text-[13px] text-ink-muted tabular-nums shrink-0">
              {formatFullTimestamp(message.received_at)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-ink-muted mr-2">To</span>
              <span className="font-mono text-[13px] text-ink break-all">{message.to_address}</span>
            </div>
            {message.forwarded === 1 && (
              <Badge variant="success" className="gap-1">
                <Forward className="h-3.5 w-3.5" />
                Forwarded
              </Badge>
            )}
          </div>
        </div>
      </header>

      {message.attachments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-canvas px-5 py-3">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary mr-1">
            <Paperclip className="h-4 w-4" />
            Attachments ({message.attachments.length})
          </span>
          {message.attachments.map((att) => (
            <a
              key={att.id}
              href={`/api/attachments/${att.id}`}
              download={att.filename}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle"
            >
              <span className="max-w-[200px] truncate font-medium">{att.filename}</span>
              <span className="font-mono text-[13px] text-ink-muted tabular-nums">
                {formatBytes(att.size_bytes)}
              </span>
              <Download className="h-4 w-4 text-ink-secondary shrink-0" />
            </a>
          ))}
        </div>
      )}

      <Tabs
        key={message.id}
        defaultValue={hasHtml ? 'html' : 'text'}
        className="flex flex-1 flex-col min-h-0"
      >
        <div className="flex items-center justify-between border-b border-border bg-canvas/60 px-5 py-2.5">
          <TabsList>
            <TabsTrigger value="html" disabled={!hasHtml}>
              HTML
            </TabsTrigger>
            <TabsTrigger value="text" disabled={hasHtml && !hasText}>
              Plain Text
            </TabsTrigger>
            <TabsTrigger value="headers">Headers</TabsTrigger>
          </TabsList>
          <span className="font-mono text-[13px] text-ink-muted tabular-nums">
            {formatBytes(message.size_bytes)}
          </span>
        </div>

        <TabsContent value="html" className="flex-1 min-h-0 m-0">
          {srcDoc ? (
            <iframe
              title={message.subject || 'Email content'}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              srcDoc={srcDoc}
              className="h-full w-full border-0 bg-white"
            />
          ) : (
            <div className="px-6 py-5 text-sm text-ink-secondary">No HTML content available.</div>
          )}
        </TabsContent>

        <TabsContent value="text" className="flex-1 min-h-0 m-0">
          <ScrollArea className="h-full">
            <pre className="whitespace-pre-wrap break-words px-6 py-5 font-mono text-[15px] leading-relaxed text-ink">
              {message.text_body || '(Empty message body)'}
            </pre>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="headers" className="flex-1 min-h-0 m-0">
          <ScrollArea className="h-full">
            {parsedHeaders.length === 0 ? (
              <div className="px-6 py-8 text-sm text-ink-secondary">
                No email headers recorded for this message.
              </div>
            ) : (
              <div className="p-5">
                <div className="overflow-hidden rounded-xl border border-border bg-canvas/50">
                  <table className="w-full border-collapse text-left font-mono text-[13px]">
                    <tbody className="divide-y divide-border">
                      {parsedHeaders.map(([key, value], idx) => (
                        <tr key={`${key}-${idx}`} className="align-top hover:bg-surface-subtle/50">
                          <th
                            scope="row"
                            className="w-44 shrink-0 whitespace-nowrap bg-canvas/80 px-3.5 py-2.5 font-semibold text-ink-secondary"
                          >
                            {key}
                          </th>
                          <td className="break-all px-3.5 py-2.5 text-ink">{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </section>
  )
}
