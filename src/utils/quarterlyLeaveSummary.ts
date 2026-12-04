/**
 * Quarterly leave math for the Leave Summary Report.
 * Month totals come from the API, including later months of a quarter that
 * has already opened. Future quarters stay closed. These rules assign the
 * 9-day usage status.
 */

export const QUARTERLY_LEAVE_LIMIT = 9

export type CalendarQuarter = 1 | 2 | 3 | 4

export const QUARTER_MONTHS: Record<
  CalendarQuarter,
  readonly [number, number, number]
> = {
  1: [1, 2, 3],
  2: [4, 5, 6],
  3: [7, 8, 9],
  4: [10, 11, 12],
}

const QUARTER_RANGE: Record<CalendarQuarter, string> = {
  1: 'January to March',
  2: 'April to June',
  3: 'July to September',
  4: 'October to December',
}

const QUARTER_OPENS: Record<CalendarQuarter, string> = {
  1: 'January 1',
  2: 'April 1',
  3: 'July 1',
  4: 'October 1',
}

/** Reporting calendar used by leave dates in this app. */
export const REPORTING_TIME_ZONE = 'Asia/Manila'

export type ReportingDate = {
  year: number
  month: number
  day: number
}

/** Calendar date in the reporting timezone. Defaults to the current instant. */
export function reportingToday(now: Date = new Date()): ReportingDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: REPORTING_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)

  return { year: read('year'), month: read('month'), day: read('day') }
}

export function quarterOfMonth(month: number): CalendarQuarter {
  return (Math.floor((month - 1) / 3) + 1) as CalendarQuarter
}

/** Completed quarters and the current quarter. Future quarters stay closed. */
export function isQuarterAvailable(
  year: number,
  quarter: CalendarQuarter,
  today: ReportingDate,
): boolean {
  if (year < today.year) return true
  if (year > today.year) return false
  return quarter <= quarterOfMonth(today.month)
}

export function quarterAvailabilityNote(quarter: CalendarQuarter): string {
  return `Available ${QUARTER_OPENS[quarter]}`
}

export function quarterSelectLabel(
  quarter: CalendarQuarter,
  available: boolean,
): string {
  const range = `Q${quarter} — ${QUARTER_RANGE[quarter]}`
  if (available) return range
  return `${range} (${quarterAvailabilityNote(quarter)})`
}

/** Label for the quarter a quarterly export would include. */
export function formatQuarterPeriod(
  year: number,
  quarter: CalendarQuarter,
): string {
  return `Q${quarter} ${year} — ${QUARTER_RANGE[quarter]}`
}

export type LeaveUsageStatus = 'Within Limit' | 'For Monitoring' | 'For Memo Review'

export type LeaveUsageFilter = 'all' | 'excess' | 'within' | 'warning' | 'memo'

export const LEAVE_USAGE_FILTERS: readonly {
  value: LeaveUsageFilter
  label: string
}[] = [
  { value: 'all', label: 'All Employees' },
  { value: 'excess', label: 'With Excess Leave (> 9 Days)' },
  { value: 'within', label: 'Within Limit (≤ 9 Days)' },
  { value: 'warning', label: 'For Monitoring (> 9 and < 10 Days)' },
  { value: 'memo', label: 'For Memo Review (≥ 10 Days)' },
]

type MonthlyLeaveUsage = Readonly<Record<number, number>>

function roundDays(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100) / 100
}

export function getLeaveUsageStatus(total: number): LeaveUsageStatus {
  if (total >= 10) {
    return 'For Memo Review'
  }

  if (total > 9) {
    return 'For Monitoring'
  }

  return 'Within Limit'
}

export function quarterlyMonthDays(
  usage: MonthlyLeaveUsage,
  quarter: CalendarQuarter,
): [number, number, number] {
  return QUARTER_MONTHS[quarter].map((month) =>
    roundDays(usage[month] ?? 0),
  ) as [number, number, number]
}

export function quarterlyTotal(
  usage: MonthlyLeaveUsage,
  quarter: CalendarQuarter,
): number {
  return roundDays(
    quarterlyMonthDays(usage, quarter).reduce((sum, days) => sum + days, 0),
  )
}

export function quarterlyExcess(total: number): number {
  return roundDays(Math.max(0, total - QUARTERLY_LEAVE_LIMIT))
}

/**
 * Approved vacation leave in the selected quarter.
 * Later months of an open quarter are included. A quarter that has not
 * started is not selectable.
 */
export function quarterlyReportedUsage(
  usage: MonthlyLeaveUsage,
  quarter: CalendarQuarter,
): {
  months: [number, number, number]
  total: number
} {
  const months = quarterlyMonthDays(usage, quarter)
  return { months, total: quarterlyTotal(usage, quarter) }
}

export function matchesLeaveUsageFilter(
  total: number,
  filter: LeaveUsageFilter,
): boolean {
  switch (filter) {
    case 'excess':
      return total > QUARTERLY_LEAVE_LIMIT
    case 'within':
      return total <= QUARTERLY_LEAVE_LIMIT
    case 'warning':
      return total > QUARTERLY_LEAVE_LIMIT && total < 10
    case 'memo':
      return total >= 10
    default:
      return true
  }
}

/** `9` stays `9`, `9.5` stays `9.5`, `0` stays `0`. */
export function formatLeaveDays(value: number): string {
  const rounded = roundDays(value)
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export type QuarterlyLeaveDateEntry = {
  date: string
  days: string
  half: 'am' | 'pm' | null
}

type CalendarDay = {
  year: number
  month: number
  day: number
}

function parseIsoDate(value: string): CalendarDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  }
}

function isNextCalendarDay(previous: CalendarDay, next: CalendarDay): boolean {
  const cursor = new Date(previous.year, previous.month - 1, previous.day)
  cursor.setDate(cursor.getDate() + 1)
  return (
    cursor.getFullYear() === next.year &&
    cursor.getMonth() + 1 === next.month &&
    cursor.getDate() === next.day
  )
}

function isFullLeaveDay(entry: QuarterlyLeaveDateEntry): boolean {
  return entry.half == null && Number(entry.days) === 1
}

function dateLabel(day: CalendarDay, text?: string): string {
  const short = MONTH_SHORT[day.month - 1] ?? 'Month'
  return text ? `${short} ${day.day} ${text}` : `${short} ${day.day}`
}

export type SampleLeaveDatePart = {
  /** Calendar day of the month, starting at 1. */
  day: number
  /** Half day. Session is set only when `half` is true. */
  half: boolean
  session?: 'AM' | 'PM'
}

/**
 * Real leave dates for one month cell.
 * Consecutive full days in the same month become a range.
 */
export function formatQuarterlyLeaveDateLabels(
  dates: readonly QuarterlyLeaveDateEntry[],
): string[] {
  const parsed = dates
    .map((entry) => ({ entry, day: parseIsoDate(entry.date) }))
    .filter(
      (item): item is { entry: QuarterlyLeaveDateEntry; day: CalendarDay } =>
        item.day != null,
    )
    .sort((left, right) => {
      const byDate = left.entry.date.localeCompare(right.entry.date)
      if (byDate !== 0) return byDate
      const rank = (half: QuarterlyLeaveDateEntry['half']) =>
        half === 'am' ? 1 : half === 'pm' ? 2 : 0
      return rank(left.entry.half) - rank(right.entry.half)
    })

  const labels: string[] = []
  let rangeStart: CalendarDay | null = null
  let rangeEnd: CalendarDay | null = null

  function flushRange() {
    if (!rangeStart || !rangeEnd) return
    const short = MONTH_SHORT[rangeStart.month - 1] ?? 'Month'
    labels.push(
      rangeStart.day === rangeEnd.day
        ? `${short} ${rangeStart.day}`
        : `${short} ${rangeStart.day}–${rangeEnd.day}`,
    )
    rangeStart = null
    rangeEnd = null
  }

  for (const item of parsed) {
    if (
      isFullLeaveDay(item.entry) &&
      rangeEnd &&
      rangeEnd.month === item.day.month &&
      isNextCalendarDay(rangeEnd, item.day)
    ) {
      rangeEnd = item.day
      continue
    }

    flushRange()

    if (isFullLeaveDay(item.entry)) {
      rangeStart = item.day
      rangeEnd = item.day
      continue
    }

    const half =
      item.entry.half === 'pm' ? 'PM' : item.entry.half === 'am' ? 'AM' : null
    labels.push(
      half
        ? dateLabel(item.day, `(0.5 ${half})`)
        : dateLabel(item.day, `(${formatLeaveDays(Number(item.entry.days))})`),
    )
  }

  flushRange()
  return labels
}

function hashSeed(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/**
 * Sample calendar days that add up to `days` for one month.
 * The same employee, year, and month always produce the same days.
 * `days` of 0 or less yields an empty list.
 */
export function sampleLeaveDateParts(
  employeeId: string,
  year: number,
  month: number,
  days: number,
): SampleLeaveDatePart[] {
  const rounded = roundDays(days)
  if (rounded <= 0) return []

  const dim = daysInMonth(year, month)
  const seed = hashSeed(`${employeeId}|${year}|${month}`)
  const halves = Math.round(rounded * 2)
  let fullDays = Math.floor(halves / 2)
  const spans: { length: number; half: boolean }[] = []
  let piece = 0
  while (fullDays > 0) {
    const max = Math.min(3, fullDays)
    const length = Math.min(fullDays, ((seed + piece * 17) % max) + 1)
    spans.push({ length, half: false })
    fullDays -= length
    piece += 1
  }
  if (halves % 2 === 1) spans.push({ length: 1, half: true })

  const occupied = spans.reduce((sum, span) => sum + span.length, 0)
  const minWidth = occupied + Math.max(0, spans.length - 1)
  const extra = Math.max(0, dim - minWidth)
  let spare = extra - (extra === 0 ? 0 : seed % (extra + 1))
  let day = 1 + (extra === 0 ? 0 : seed % (extra + 1))
  const parts: SampleLeaveDatePart[] = []

  spans.forEach((span, index) => {
    const start = Math.min(day, dim)
    const end = Math.min(dim, start + span.length - 1)
    for (let cursor = start; cursor <= end; cursor += 1) {
      parts.push(
        span.half
          ? {
              day: cursor,
              half: true,
              session: (seed + cursor) % 2 === 0 ? 'AM' : 'PM',
            }
          : { day: cursor, half: false },
      )
    }
    if (index < spans.length - 1) {
      const gapsLeft = spans.length - 1 - index
      const bonus =
        gapsLeft <= 1 || spare === 0 ? spare : (seed + index) % (spare + 1)
      spare -= bonus
      day = end + 2 + bonus
    }
  })

  return parts
}

/** Excel lists every recorded day. A half day is marked `(AM)` or `(PM)`. */
export function formatExcelLeaveDates(
  dates: readonly QuarterlyLeaveDateEntry[],
): string {
  return [...dates]
    .map((entry) => ({ entry, day: parseIsoDate(entry.date) }))
    .filter(
      (item): item is { entry: QuarterlyLeaveDateEntry; day: CalendarDay } =>
        item.day != null,
    )
    .sort((left, right) => {
      const byDate = left.entry.date.localeCompare(right.entry.date)
      if (byDate !== 0) return byDate
      const rank = (half: QuarterlyLeaveDateEntry['half']) =>
        half === 'am' ? 1 : half === 'pm' ? 2 : 0
      return rank(left.entry.half) - rank(right.entry.half)
    })
    .map(({ entry, day }) => {
      const label = String(day.day).padStart(2, '0')
      if (entry.half === 'am') return `${label} (AM)`
      if (entry.half === 'pm') return `${label} (PM)`
      return label
    })
    .join(', ')
}

/** Excel lists every day. A half day is marked `(AM)` or `(PM)`. */
export function formatExcelSampleLeaveDates(
  parts: readonly SampleLeaveDatePart[],
): string {
  return parts
    .map((part) => {
      const label = String(part.day).padStart(2, '0')
      if (!part.half) return label
      return `${label} (${part.session ?? 'AM'})`
    })
    .join(', ')
}
