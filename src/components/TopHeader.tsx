import { Megaphone, Menu } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useWhatsNew } from '../hooks/useWhatsNew'

type TopHeaderProps = {
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
  onOpenWhatsNew: () => void
}

export function TopHeader({
  sidebarCollapsed,
  onToggleSidebar,
  onOpenWhatsNew,
}: TopHeaderProps) {
  const { user } = useAuth()
  const { unread } = useWhatsNew()

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-white pl-4 pr-6">
      <button
        type="button"
        onClick={onToggleSidebar}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-text-gray transition-colors hover:bg-background hover:text-text-black"
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <Menu className="size-5" strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenWhatsNew}
          className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-md text-text-gray transition-colors hover:bg-primary/10 hover:text-primary"
          aria-label={
            unread ? "What's New, unread updates" : "What's New"
          }
          title="What's New"
        >
          <Megaphone className="size-5" strokeWidth={2} aria-hidden="true" />
          {unread ? (
            <span
              className="absolute top-1.5 right-1.5 size-2 rounded-full bg-secondary"
              aria-hidden="true"
            />
          ) : null}
        </button>
        <span
          className="h-5 w-px shrink-0 bg-border"
          role="separator"
          aria-hidden="true"
        />
        <p className="min-w-0 truncate text-h2">
          <span className="font-normal text-text-gray">Hello, </span>
          <span className="font-semibold text-primary">{user.name}</span>
        </p>
      </div>
    </header>
  )
}
