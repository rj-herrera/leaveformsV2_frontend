/**
 * Browser stand-in for per-user read state. Replaced when the What's New
 * API is connected. Keyed by employee id so two accounts on this browser
 * do not share a dot.
 */

const listeners = new Set<() => void>()
const memory = new Map<string, string | null>()
const snapshots = new Map<string, string | null>()

function storageKey(userId: string): string {
  return `leaveforms.whatsNew.acknowledgedReleaseId.${userId}`
}

function readStored(userId: string): string | null {
  if (memory.has(userId)) return memory.get(userId) ?? null

  try {
    const value = window.localStorage.getItem(storageKey(userId))
    const stored = value && value.trim() !== '' ? value : null
    memory.set(userId, stored)
    return stored
  } catch {
    memory.set(userId, null)
    return null
  }
}

export function subscribeWhatsNewRead(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange)
  return () => {
    listeners.delete(onStoreChange)
  }
}

export function getAcknowledgedReleaseId(userId: string): string | null {
  const value = readStored(userId)
  if (snapshots.has(userId) && snapshots.get(userId) === value) {
    return snapshots.get(userId) ?? null
  }

  snapshots.set(userId, value)
  return value
}

export function acknowledgeRelease(userId: string, releaseId: string): void {
  memory.set(userId, releaseId)
  snapshots.set(userId, releaseId)

  try {
    window.localStorage.setItem(storageKey(userId), releaseId)
  } catch {
    // The in-memory value still clears the dot for this session.
  }

  for (const listener of listeners) listener()
}
