import { CalendarDays, Clock, UserRound, BookUser } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TeamCalendarEntry } from '../../api/types'
import { formatDayTypeLabel } from '../../utils/leaveDates'

type TooltipPosition = {
  top: number
  left: number
  height: number
}

function groupLabel(entry: TeamCalendarEntry): string {
  const group = entry.employee?.group
  if (!group) return '—'
  // return group.abbreviation?.trim() || group.name?.trim() || '—'
  return group.name?.trim() || '—'
}

export type LeaveTooltipLine = {
  icon: 'employee' | 'group' | 'time' | 'date'
  label: string
  /** Keep long text inside the card. */
  wrap?: boolean
}

const LINE_ICONS = {
  employee: UserRound,
  group: BookUser,
  time: Clock,
  date: CalendarDays,
} as const

type CalendarLeaveTooltipProps = {
  entry?: TeamCalendarEntry
  lines?: LeaveTooltipLine[]
  children: React.ReactElement
  /** Extra classes for the hover target. */
  triggerClassName?: string
  /** `bottom` opens under the trigger when there is no room above it. */
  placement?: 'top' | 'bottom'
}

export function CalendarLeaveTooltip({
  entry,
  lines,
  children,
  triggerClassName = '',
  placement = 'top',
}: CalendarLeaveTooltipProps) {
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState<TooltipPosition | null>(null)
  const triggerRef = useRef<HTMLDivElement>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)

  function computePosition() {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPosition({
      top: rect.top + window.scrollY,
      left: rect.left + rect.width / 2 + window.scrollX,
      height: rect.height,
    })
  }

  function show() {
    computePosition()
    setVisible(true)
  }

  function hide() {
    setVisible(false)
  }

  useEffect(() => {
    if (!visible) return

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') hide()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [visible])

  const rows: LeaveTooltipLine[] = entry
    ? [
        { icon: 'employee', label: entry.employee?.name?.trim() || '—' },
        { icon: 'group', label: groupLabel(entry) },
        { icon: 'time', label: formatDayTypeLabel(entry.day_type) },
      ]
    : (lines ?? [])

  const wraps = rows.some((row) => row.wrap)
  const widthClass =
    entry && !lines
      ? 'w-48'
      : wraps
        ? 'w-64'
        : 'w-max min-w-48 max-w-xs'

  const tooltip =
    visible && position
      ? createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            style={{
              position: 'fixed',
              top:
                placement === 'bottom'
                  ? position.top + position.height + 8
                  : position.top - 8,
              left: position.left,
              transform:
                placement === 'bottom'
                  ? 'translate(-50%, 0)'
                  : 'translate(-50%, -100%)',
              zIndex: 70,
            }}
            className={`pointer-events-none rounded-lg border border-border bg-surface px-3 py-2.5 shadow-[0_4px_14px_rgba(33,37,41,0.12)] ${widthClass}`}
          >
            <ul className="space-y-1.5">
              {rows.map((row) => {
                const Icon = LINE_ICONS[row.icon]
                return (
                  <TooltipRow
                    key={`${row.icon}-${row.label}`}
                    icon={
                      <Icon
                        className={`size-3.5 shrink-0 text-text-gray ${row.wrap ? 'mt-0.5' : ''}`}
                        aria-hidden="true"
                      />
                    }
                    label={row.label}
                    truncate={!row.wrap && row.icon !== 'date'}
                    wrap={row.wrap}
                  />
                )
              })}
            </ul>
            {placement === 'bottom' ? (
              <>
                <span
                  aria-hidden="true"
                  className="absolute bottom-full left-1/2 -translate-x-1/2 border-6 border-transparent border-b-border"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-full left-1/2 -translate-x-1/2 border-[7px] border-transparent border-b-surface"
                  style={{ marginBottom: '-1px' }}
                />
              </>
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-full -translate-x-1/2 border-6 border-transparent border-t-border"
                />
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-full -translate-x-1/2 border-[7px] border-transparent border-t-surface"
                  style={{ marginTop: '-1px' }}
                />
              </>
            )}
          </div>,
          document.body,
        )
      : null

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className={`cursor-default ${triggerClassName}`}
      >
        {children}
      </div>
      {tooltip}
    </>
  )
}

function TooltipRow({
  icon,
  label,
  truncate = true,
  wrap = false,
}: {
  icon: React.ReactNode
  label: string
  truncate?: boolean
  wrap?: boolean
}) {
  return (
    <li className={`flex gap-2 ${wrap ? 'items-start' : 'items-center'}`}>
      {icon}
      <span
        className={`text-small text-text-black ${wrap ? 'min-w-0 whitespace-normal' : truncate ? 'min-w-0 truncate' : 'whitespace-nowrap'}`}
      >
        {label}
      </span>
    </li>
  )
}
