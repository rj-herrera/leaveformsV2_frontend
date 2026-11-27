/**
 * Quarterly leave math for the Leave Summary Report.
 * Month totals come from the API. These rules blank future months and
 * assign the 9-day usage status.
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

/** A month has started once its first calendar day is reached. */
export function monthHasStarted(
  year: number,
  month: number,
  today: ReportingDate,
): boolean {
  if (year < today.year) return true
  if (year > today.year) return false
  return month <= today.month
}

/** Label for the quarter a quarterly export would include. */
export function formatQuarterPeriod(
  year: number,
  quarter: CalendarQuarter,
): string {
  return `Q${quarter} ${year} — ${QUARTER_RANGE[quarter]}`
}

export type LeaveUsageStatus = 'Within Limit' | 'Warning' | 'For Memo Review'

export type LeaveUsageFilter = 'all' | 'excess' | 'within' | 'warning' | 'memo'

export const LEAVE_USAGE_FILTERS: readonly {
  value: LeaveUsageFilter
  label: string
}[] = [
  { value: 'all', label: 'All Employees' },
  { value: 'excess', label: 'With Excess Leave (> 9 Days)' },
  { value: 'within', label: 'Within Limit (≤ 9 Days)' },
  { value: 'warning', label: 'Warning (> 9 and < 10 Days)' },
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
    return 'Warning'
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
 * Leave already taken in the quarter.
 * Months that have not started are `null` and are left out of the total.
 */
export function quarterlyReportedUsage(
  usage: MonthlyLeaveUsage,
  year: number,
  quarter: CalendarQuarter,
  today: ReportingDate,
): {
  months: [number | null, number | null, number | null]
  total: number
} {
  const months = QUARTER_MONTHS[quarter].map((month) =>
    monthHasStarted(year, month, today) ? roundDays(usage[month] ?? 0) : null,
  ) as [number | null, number | null, number | null]
  const total = roundDays(
    months.reduce<number>((sum, days) => sum + (days ?? 0), 0),
  )
  return { months, total }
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
