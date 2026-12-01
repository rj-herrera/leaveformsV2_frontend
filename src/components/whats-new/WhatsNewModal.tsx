import { useEffect, useId, useRef, useState } from 'react'
import {
  Megaphone,
  MinusCircle,
  PlusCircle,
  RefreshCw,
  Wrench,
  X,
  Loader2,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '../ui/Button'
import { FilterSelect } from '../ui/FilterSelect'
import { useWhatsNew } from '../../hooks/useWhatsNew'
import type { WhatsNewCategoryId } from '../../data/whatsNewCatalog'

const CATEGORY_PRESENTATION: Record<
  WhatsNewCategoryId,
  { label: string; icon: LucideIcon; className: string }
> = {
  new: {
    label: 'NEW',
    icon: PlusCircle,
    className: 'text-status-approved',
  },
  updated: {
    label: 'UPDATED',
    icon: RefreshCw,
    className: 'text-status-converted',
  },
  fixed: {
    label: 'FIXED',
    icon: Wrench,
    className: 'text-status-pending-conversion',
  },
  removed: {
    label: 'REMOVED',
    icon: MinusCircle,
    className: 'text-status-rejected/80',
  },
}

const FOCUSABLE =
  'button:not([disabled]), select:not([disabled]), a[href], textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

type WhatsNewModalProps = {
  open: boolean
  onClose: () => void
}

export function WhatsNewModal({ open, onClose }: WhatsNewModalProps) {
  const { status, releases, latestReleaseId, markRead, reload } = useWhatsNew()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  const selected =
    releases.find((release) => release.id === selectedId) ??
    releases.find((release) => release.id === latestReleaseId) ??
    releases[0] ??
    null
  const selectedReleaseId = selected?.id ?? null

  useEffect(() => {
    if (!open) return
    setSelectedId(latestReleaseId)
  }, [open, latestReleaseId])

  useEffect(() => {
    if (!open || selectedReleaseId == null) return
    markRead(selectedReleaseId)
  }, [open, selectedReleaseId, markRead])

  useEffect(() => {
    if (!open) return
    scrollRef.current?.scrollTo({ top: 0 })
  }, [open, selected?.id])

  useEffect(() => {
    if (!open) return

    const previous = document.activeElement
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.focus()
    })

    return () => {
      window.cancelAnimationFrame(frame)
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab' || !dialogRef.current) return

      const nodes = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ]
      if (nodes.length === 0) return

      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === first || active === dialogRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  if (!open) return null

  const showNotes = status === 'ready' && selected != null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-overlay"
        aria-label="Close dialog"
        onClick={onClose}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative z-10 flex h-[85vh] w-[85vw] flex-col overflow-hidden rounded-lg border border-border bg-surface outline-none"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Megaphone
              className="size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <h2 id={titleId} className="truncate text-h2 text-text-black">
              What's New
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {showNotes ? (
              <FilterSelect
                label="Release version"
                value={selected.id}
                onChange={setSelectedId}
                options={releases.map((release) => ({
                  value: release.id,
                  label: release.version,
                }))}
                fitContent
              />
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-text-gray transition-colors hover:bg-surface-muted hover:text-text-black"
              aria-label="Close"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-auto px-5 py-4"
        >
          {status === 'loading' ? (
            <p className="flex items-center gap-2 text-body text-text-gray">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading updates…
            </p>
          ) : null}

          {status === 'error' ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-body text-text-black">
                Updates could not be loaded.
              </p>
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            </div>
          ) : null}

          {status === 'ready' && selected == null ? (
            <p className="text-body text-text-gray">No updates yet.</p>
          ) : null}

          {showNotes ? (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-h2 text-text-black">{selected.title}</h3>
                {selected.isLatest ? (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-small font-semibold text-primary">
                    Latest
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-small text-text-gray">
                {selected.releasedOnLabel}
              </p>
              {selected.summary ? (
                <p className="mt-1.5 text-body font-normal text-text-gray">
                  {selected.summary}
                </p>
              ) : null}

              <div className="mt-5 flex flex-col">
                {selected.categories.map((category, index) => {
                  const presentation = CATEGORY_PRESENTATION[category.id]
                  const Icon = presentation.icon

                  return (
                    <section
                      key={category.id}
                      className={
                        index === 0 ? '' : 'mt-4 border-t border-border pt-4'
                      }
                    >
                      <h4
                        className={`flex items-center gap-2 text-body font-semibold tracking-wide ${presentation.className}`}
                      >
                        <Icon className="size-5 shrink-0" aria-hidden="true" />
                        {presentation.label}
                      </h4>
                      <ul className="mt-2.5 list-disc space-y-2.5 pl-6 marker:text-text-gray">
                        {category.notes.map((note) => (
                          <li key={note.id}>
                            <p className="text-base font-semibold text-text-black">
                              {note.title}
                            </p>
                            <p className="text-body font-normal text-text-gray">
                              {note.description}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
