import { Menu } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

type TopHeaderProps = {
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
}

export function TopHeader({
  sidebarCollapsed,
  onToggleSidebar,
}: TopHeaderProps) {
  const { user } = useAuth()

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
        <p className="min-w-0 truncate text-h2">
          <span className="font-normal text-text-gray">Hello, </span>
          <span className="font-semibold text-primary">{user.name}</span>
        </p>
      </div>
    </header>
  )
}
