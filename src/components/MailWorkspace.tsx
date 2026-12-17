import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useVisitorFingerprint } from '@/lib/fingerprint'
import { copyToClipboard } from '@/lib/format'
import type { AliasRecord, DomainRecord, UserRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
import { AdminDialog } from './AdminDialog'
import { AliasRail } from './AliasRail'
import { ChangelogDialog } from './ChangelogDialog'
import { ForwardingDialog } from './ForwardingDialog'
import { InstantBar } from './InstantBar'
import { MessageListPane } from './MessageListPane'
import { MessageReaderPane } from './MessageReaderPane'
import { NewBurnerDialog } from './NewBurnerDialog'

interface MailWorkspaceProps {
  user: UserRecord
  domains: DomainRecord[]
  onSignOut: () => void
}

type MobilePane = 'aliases' | 'messages' | 'reader'

export function MailWorkspace({ user, domains, onSignOut }: MailWorkspaceProps) {
  const [selectedAliasId, setSelectedAliasId] = useState<string | null>(null)
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null)
  const [mobilePane, setMobilePane] = useState<MobilePane>('aliases')

  const [newBurnerOpen, setNewBurnerOpen] = useState(false)
  const [forwardingOpen, setForwardingOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [changelogOpen, setChangelogOpen] = useState(false)

  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const queryClient = useQueryClient()
  const _visitorId = useVisitorFingerprint()
  const autoCreatedRef = useRef(false)

  const aliasesQuery = useQuery({
    queryKey: ['aliases'],
    queryFn: api.listAliases,
    refetchInterval: 10000,
  })

  const aliases = aliasesQuery.data?.aliases ?? []
  const activeDomains = domains.filter((d) => d.enabled === 1 && d.status === 'active')

  const autoRetryCountRef = useRef(0)

  // Instant burner on first visit when user has 0 active aliases
  const autoCreateMutation = useMutation({
    mutationFn: (domainId: string) =>
      api.createAlias({ domain_id: domainId, expiry: '10m', forward_enabled: false }),
    onSuccess: (data) => {
      queryClient.setQueryData<{ aliases: AliasRecord[] }>(['aliases'], (prev) => ({
        aliases: [data.alias, ...(prev?.aliases ?? []).filter((a) => a.id !== data.alias.id)],
      }))
      queryClient.invalidateQueries({ queryKey: ['aliases'] })
      setSelectedAliasId(data.alias.id)
    },
    onError: () => {
      if (autoRetryCountRef.current < 2) {
        autoRetryCountRef.current += 1
        autoCreatedRef.current = false
      }
    },
  })

  useEffect(() => {
    if (
      aliasesQuery.isFetched &&
      !aliasesQuery.isError &&
      aliases.length === 0 &&
      activeDomains.length > 0 &&
      !autoCreatedRef.current &&
      !autoCreateMutation.isPending
    ) {
      autoCreatedRef.current = true
      autoCreateMutation.mutate(activeDomains[0].id)
    }
  }, [aliasesQuery.isFetched, aliasesQuery.isError, aliases.length, activeDomains.length])

  useEffect(() => {
    if (aliases.length === 0) {
      setSelectedAliasId(null)
      setSelectedMessageId(null)
      return
    }
    if (!selectedAliasId || !aliases.some((a) => a.id === selectedAliasId)) {
      setSelectedAliasId(aliases[0].id)
      setSelectedMessageId(null)
    }
  }, [aliases, selectedAliasId])

  const selectedAlias = aliases.find((a) => a.id === selectedAliasId) ?? null

  const totalUnread = aliases.reduce((sum, alias) => sum + (alias.unread_count ?? 0), 0)

  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) BurnerMail` : 'BurnerMail'
    return () => {
      document.title = 'BurnerMail'
    }
  }, [totalUnread])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (newBurnerOpen || forwardingOpen || adminOpen || changelogOpen) return

      const target = e.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"]')
        ) {
          return
        }
      }

      const key = e.key.toLowerCase()
      if (key === 'c') {
        if (selectedAlias) {
          e.preventDefault()
          void copyToClipboard(selectedAlias.address, 'Copied burner address')
        }
      } else if (key === 'n') {
        e.preventDefault()
        setNewBurnerOpen(true)
      } else if (key === 'r') {
        e.preventDefault()
        void queryClient.invalidateQueries({ queryKey: ['aliases'] })
        if (selectedAliasId) {
          void queryClient.invalidateQueries({ queryKey: ['messages', selectedAliasId] })
        }
        toast.info('Refreshing burners and inbox')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    selectedAlias,
    selectedAliasId,
    newBurnerOpen,
    forwardingOpen,
    adminOpen,
    changelogOpen,
    queryClient,
  ])

  const handleSelectAlias = (aliasId: string) => {
    setSelectedAliasId(aliasId)
    setSelectedMessageId(null)
    setMobilePane('messages')
  }

  const handleSelectMessage = (messageId: string) => {
    setSelectedMessageId(messageId)
    setMobilePane('reader')
  }

  const handleCreatedAlias = (alias: AliasRecord) => {
    setSelectedAliasId(alias.id)
    setSelectedMessageId(null)
    setMobilePane('messages')
  }

  const handleAliasBurned = (burnedId: string) => {
    setSelectedMessageId(null)
    setSelectedAliasId((prev) => {
      if (prev !== burnedId) return prev
      const next = aliases.find((a) => a.id !== burnedId)
      return next?.id ?? null
    })
    setMobilePane('aliases')
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-canvas">
      <InstantBar
        user={user}
        activeAlias={selectedAlias}
        now={now}
        onOpenNewBurner={() => setNewBurnerOpen(true)}
        onOpenChangelog={() => setChangelogOpen(true)}
        onOpenForwarding={() => setForwardingOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        onSignOut={onSignOut}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={cn(
            'h-full w-full shrink-0 md:w-[280px] lg:w-[300px]',
            mobilePane === 'aliases' ? 'block' : 'hidden md:block',
          )}
        >
          <AliasRail
            aliases={aliases}
            isLoading={aliasesQuery.isLoading}
            selectedAliasId={selectedAliasId}
            now={now}
            onSelectAlias={handleSelectAlias}
            onOpenNewBurner={() => setNewBurnerOpen(true)}
          />
        </div>

        <div
          className={cn(
            'h-full w-full shrink-0 md:flex-1 lg:w-[392px] lg:flex-none',
            mobilePane === 'messages' ? 'block' : 'hidden md:block',
            mobilePane === 'reader' && 'md:hidden lg:block',
          )}
        >
          <MessageListPane
            alias={selectedAlias}
            selectedMessageId={selectedMessageId}
            now={now}
            onSelectMessage={handleSelectMessage}
            onAliasBurned={handleAliasBurned}
            onMobileBack={() => setMobilePane('aliases')}
          />
        </div>

        <div
          className={cn(
            'h-full min-w-0 flex-1',
            mobilePane === 'reader' ? 'block' : 'hidden lg:block',
          )}
        >
          <MessageReaderPane
            aliasId={selectedAliasId}
            messageId={selectedMessageId}
            onDeleted={() => {
              setSelectedMessageId(null)
              setMobilePane('messages')
            }}
            onMobileBack={() => setMobilePane('messages')}
          />
        </div>
      </div>

      <NewBurnerDialog
        open={newBurnerOpen}
        onOpenChange={setNewBurnerOpen}
        user={user}
        domains={domains}
        onCreated={handleCreatedAlias}
        onOpenForwarding={() => setForwardingOpen(true)}
      />

      <ForwardingDialog
        open={forwardingOpen}
        onOpenChange={setForwardingOpen}
        user={user}
      />

      <ChangelogDialog open={changelogOpen} onOpenChange={setChangelogOpen} />

      {user.role === 'admin' && (
        <AdminDialog open={adminOpen} onOpenChange={setAdminOpen} />
      )}
    </div>
  )
}
