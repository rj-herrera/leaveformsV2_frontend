import { useCallback, useSyncExternalStore } from 'react'
import { useAuth } from '../auth/AuthContext'
import {
  presentWhatsNew,
  type WhatsNewReleaseView,
} from '../whats-new/presentWhatsNew'
import {
  acknowledgeRelease,
  getAcknowledgedReleaseId,
  subscribeWhatsNewRead,
} from '../whats-new/whatsNewReadStorage'

export type WhatsNewLoadStatus = 'loading' | 'ready' | 'error'

type WhatsNewState = {
  status: WhatsNewLoadStatus
  releases: WhatsNewReleaseView[]
  latestReleaseId: string | null
  unread: boolean
  markRead: (releaseId: string) => void
  reload: () => void
}

export function useWhatsNew(): WhatsNewState {
  const { user } = useAuth()
  const acknowledgedReleaseId = useSyncExternalStore(
    subscribeWhatsNewRead,
    () => getAcknowledgedReleaseId(user.id),
    () => null,
  )

  const catalog = presentWhatsNew(
    { approver: user.roles.approver, admin: user.roles.admin },
    acknowledgedReleaseId,
  )

  const markRead = useCallback(
    (releaseId: string) => {
      if (releaseId !== catalog.latestReleaseId) return
      if (acknowledgedReleaseId === releaseId) return
      acknowledgeRelease(user.id, releaseId)
    },
    [acknowledgedReleaseId, catalog.latestReleaseId, user.id],
  )

  const status: WhatsNewLoadStatus = 'ready'

  return {
    status,
    releases: catalog.releases,
    latestReleaseId: catalog.latestReleaseId,
    unread: catalog.unread,
    markRead,
    reload: () => {
      // Local catalog. Reloading starts once the What's New API is connected.
    },
  }
}
