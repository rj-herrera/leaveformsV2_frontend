/**
 * Client-side quarterly leave math for the Leave Summary Report prototype.
 * Replace the mock source later without changing these rules.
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

function hashSeed(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export type SampleLeaveDatePart = {
  /** Calendar day of the month, starting at 1. */
  day: number
  /** Half day. Session is set only when `half` is true. */
  half: boolean
  session?: 'AM' | 'PM'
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

/**
 * Hover label for the sample days. Contiguous full days stay a range.
 * A half day keeps the `(0.5)` marker. Excel uses the part's AM or PM session.
 */
export function formatSampleLeaveDates(
  employeeId: string,
  year: number,
  month: number,
  days: number,
): string {
  const parts = sampleLeaveDateParts(employeeId, year, month, days)
  if (parts.length === 0) return 'No leave taken'

  const short = MONTH_SHORT[month - 1] ?? 'Month'
  const labels: string[] = []
  let index = 0
  while (index < parts.length) {
    const part = parts[index]
    if (!part) break
    if (part.half) {
      labels.push(`${short} ${part.day} (0.5)`)
      index += 1
      continue
    }
    let end = part.day
    let next = index + 1
    while (
      next < parts.length &&
      parts[next] &&
      !parts[next].half &&
      parts[next].day === end + 1
    ) {
      end = parts[next].day
      next += 1
    }
    if (part.day === end) labels.push(`${short} ${part.day}`)
    else labels.push(`${short} ${part.day}–${end}`)
    index = next
  }

  return labels.join(', ')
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
