import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  Globe,
  RefreshCw,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { AdminUserView, DomainRecord } from '@/lib/types'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'
import { Input } from './ui/input'
import { ScrollArea } from './ui/scroll-area'
import { Switch } from './ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

interface AdminDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AdminDialog({ open, onOpenChange }: AdminDialogProps) {
  const queryClient = useQueryClient()
  const [preApproveEmail, setPreApproveEmail] = useState('')
  const [preApproveName, setPreApproveName] = useState('')
  const [fallbackDrafts, setFallbackDrafts] = useState<Record<string, string>>({})

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: api.adminListUsers,
    enabled: open,
  })

  const domainsQuery = useQuery({
    queryKey: ['admin', 'domains'],
    queryFn: api.adminListDomains,
    enabled: open,
  })

  const users = usersQuery.data?.users ?? []
  const domains = domainsQuery.data?.domains ?? []

  const preApproveMutation = useMutation({
    mutationFn: () =>
      api.adminPreApproveUser({
        email: preApproveEmail.trim().toLowerCase(),
        name: preApproveName.trim() || undefined,
      }),
    onSuccess: () => {
      setPreApproveEmail('')
      setPreApproveName('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('User pre-approved')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not pre-approve user')
    },
  })

  const updateUserMutation = useMutation({
    mutationFn: api.adminUpdateUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast.success('User updated')
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not update user')
    },
  })

  const syncDomainsMutation = useMutation({
    mutationFn: api.adminSyncDomains,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'domains'] })
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast.success(`Synced domains (${res.added} added, ${res.updated} updated)`)
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not sync domains from Cloudflare')
    },
  })

  const updateDomainMutation = useMutation({
    mutationFn: api.adminUpdateDomain,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'domains'] })
      queryClient.invalidateQueries({ queryKey: ['me'] })
      if (variables.wire_worker) {
        toast.success('Email Worker wired to domain catch-all')
      } else {
        toast.success('Domain saved')
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Could not update domain')
    },
  })

  const handleToggleUserDomain = (user: AdminUserView, domainId: string) => {
    const exists = user.allowed_domain_ids.includes(domainId)
    const nextIds = exists
      ? user.allowed_domain_ids.filter((id) => id !== domainId)
      : [...user.allowed_domain_ids, domainId]
    updateUserMutation.mutate({ user_id: user.id, allowed_domain_ids: nextIds })
  }

  const getFallbackValue = (domain: DomainRecord) => {
    if (domain.id in fallbackDrafts) return fallbackDrafts[domain.id]
    return domain.fallback_forward_to ?? ''
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden">
        <div className="border-b border-border px-6 py-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-ember" />
              Admin panel
            </DialogTitle>
            <DialogDescription>
              Manage workspace users, domain access, and Cloudflare Email Routing catch-all workers.
            </DialogDescription>
          </DialogHeader>
        </div>

        <Tabs defaultValue="users" className="flex flex-col">
          <div className="flex items-center justify-between border-b border-border bg-canvas px-6 py-2.5">
            <TabsList>
              <TabsTrigger value="users" className="gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Users ({users.length})
              </TabsTrigger>
              <TabsTrigger value="domains" className="gap-1.5">
                <Globe className="h-3.5 w-3.5" />
                Domains ({domains.length})
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="users" className="m-0">
            <div className="border-b border-border bg-surface px-6 py-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!preApproveEmail.trim()) return
                  preApproveMutation.mutate()
                }}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
              >
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="preapprove-email" className="text-sm font-medium text-ink">
                    Pre-approve Gmail
                  </label>
                  <Input
                    id="preapprove-email"
                    type="email"
                    value={preApproveEmail}
                    onChange={(e) => setPreApproveEmail(e.target.value)}
                    placeholder="teammate@gmail.com"
                    className="font-mono text-sm"
                    required
                  />
                </div>
                <div className="sm:w-44 space-y-1.5">
                  <label htmlFor="preapprove-name" className="text-sm font-medium text-ink">
                    Name <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <Input
                    id="preapprove-name"
                    value={preApproveName}
                    onChange={(e) => setPreApproveName(e.target.value)}
                    placeholder="Display name"
                  />
                </div>
                <Button
                  type="submit"
                  size="default"
                  disabled={preApproveMutation.isPending || !preApproveEmail.trim()}
                >
                  <UserPlus className="h-4 w-4" />
                  {preApproveMutation.isPending ? 'Adding...' : 'Pre-approve'}
                </Button>
              </form>
            </div>

            <ScrollArea className="h-[400px]">
              <div className="divide-y divide-border px-6">
                {usersQuery.isLoading ? (
                  <div className="py-12 text-center text-sm text-ink-muted">Loading users...</div>
                ) : users.length === 0 ? (
                  <div className="py-12 text-center text-sm text-ink-muted">No users found.</div>
                ) : (
                  users.map((u) => {
                    const statusVariant =
                      u.status === 'approved'
                        ? 'success'
                        : u.status === 'rejected'
                          ? 'danger'
                          : 'warning'

                    return (
                      <div key={u.id} className="py-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] font-semibold text-ink">
                                {u.name || u.email}
                              </span>
                              <Badge variant={statusVariant}>{u.status}</Badge>
                              {u.role === 'admin' && <Badge variant="ember">admin</Badge>}
                              <span className="font-mono text-[13px] text-ink-muted tabular-nums">
                                {u.alias_count} {u.alias_count === 1 ? 'alias' : 'aliases'}
                              </span>
                            </div>
                            <div className="mt-0.5 font-mono text-[13px] text-ink-secondary break-all">
                              {u.email}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {u.status !== 'approved' && (
                              <Button
                                size="default"
                                variant="outline"
                                onClick={() =>
                                  updateUserMutation.mutate({ user_id: u.id, status: 'approved' })
                                }
                                disabled={updateUserMutation.isPending}
                              >
                                <UserCheck className="h-4 w-4 text-success" />
                                Approve
                              </Button>
                            )}
                            {u.status !== 'rejected' && u.role !== 'admin' && (
                              <Button
                                size="default"
                                variant="ghost"
                                onClick={() =>
                                  updateUserMutation.mutate({ user_id: u.id, status: 'rejected' })
                                }
                                disabled={updateUserMutation.isPending}
                              >
                                <UserX className="h-4 w-4 text-danger" />
                                Reject
                              </Button>
                            )}
                          </div>
                        </div>

                        {domains.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-medium text-ink-muted">Domains:</span>
                            {domains.map((d) => {
                              const checked = u.allowed_domain_ids.includes(d.id)
                              return (
                                <label
                                  key={d.id}
                                  className="inline-flex items-center gap-2 rounded-md border border-border bg-canvas px-2.5 py-1.5 text-[13px] font-mono text-ink cursor-pointer hover:border-border-strong select-none"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleUserDomain(u, d.id)}
                                    disabled={updateUserMutation.isPending}
                                    className="h-4 w-4 rounded accent-ember cursor-pointer"
                                  />
                                  <span>{d.domain}</span>
                                </label>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="domains" className="m-0">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-6 py-3.5">
              <p className="text-sm text-ink-secondary">
                Pull active zones from Cloudflare and wire their catch-all Email Routing rule to this Worker.
              </p>
              <Button
                size="default"
                onClick={() => syncDomainsMutation.mutate()}
                disabled={syncDomainsMutation.isPending}
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncDomainsMutation.isPending ? 'animate-spin' : ''}`}
                />
                {syncDomainsMutation.isPending ? 'Syncing...' : 'Sync from Cloudflare'}
              </Button>
            </div>

            <ScrollArea className="h-[400px]">
              <div className="divide-y divide-border px-6">
                {domainsQuery.isLoading ? (
                  <div className="py-12 text-center text-sm text-ink-muted">Loading domains...</div>
                ) : domains.length === 0 ? (
                  <div className="py-12 text-center text-sm text-ink-muted">
                    No domains synced yet. Click Sync from Cloudflare to import zones.
                  </div>
                ) : (
                  domains.map((d) => {
                    const fallbackVal = getFallbackValue(d)
                    return (
                      <div key={d.id} className="py-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-sm font-medium text-ink">
                              {d.domain}
                            </span>
                            <Badge variant={d.status === 'active' ? 'success' : 'warning'}>
                              {d.status}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-3">
                            <label className="inline-flex items-center gap-2 text-sm text-ink-secondary cursor-pointer">
                              <span>Enabled</span>
                              <Switch
                                checked={d.enabled === 1}
                                onCheckedChange={(checked) =>
                                  updateDomainMutation.mutate({
                                    domain_id: d.id,
                                    enabled: checked,
                                  })
                                }
                                disabled={updateDomainMutation.isPending}
                                aria-label={`Enable ${d.domain}`}
                              />
                            </label>

                            <Button
                              size="default"
                              variant="outline"
                              onClick={() =>
                                updateDomainMutation.mutate({
                                  domain_id: d.id,
                                  wire_worker: true,
                                })
                              }
                              disabled={updateDomainMutation.isPending}
                            >
                              <Zap className="h-4 w-4 text-ember" />
                              Wire Email Worker
                            </Button>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <label
                            htmlFor={`fallback-${d.id}`}
                            className="shrink-0 text-sm text-ink-secondary sm:w-44"
                          >
                            Fallback catch-all email
                          </label>
                          <div className="flex flex-1 items-center gap-2">
                            <Input
                              id={`fallback-${d.id}`}
                              type="email"
                              value={fallbackVal}
                              onChange={(e) =>
                                setFallbackDrafts((prev) => ({
                                  ...prev,
                                  [d.id]: e.target.value,
                                }))
                              }
                              placeholder="fallback@gmail.com (optional)"
                              className="h-9 font-mono text-sm"
                            />
                            <Button
                              size="default"
                              variant="secondary"
                              onClick={() =>
                                updateDomainMutation.mutate({
                                  domain_id: d.id,
                                  fallback_forward_to: fallbackVal.trim() || null,
                                })
                              }
                              disabled={updateDomainMutation.isPending}
                            >
                              <Check className="h-4 w-4" />
                              Save
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
