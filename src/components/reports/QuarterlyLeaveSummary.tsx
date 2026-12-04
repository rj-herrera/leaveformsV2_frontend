import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ApiError } from '../../api/axios-client'
import type { QuarterlyLeaveUsageReport } from '../../api/types'
import {
  useAdminQuarterlyLeaveUsage,
  useTeamQuarterlyLeaveUsage,
} from '../../hooks/api/useQuarterlyLeaveUsage'
import { downloadQuarterlyLeaveSummaryExcel } from '../../utils/exportQuarterlyLeaveSummaryExcel'
import { CalendarLeaveTooltip } from '../leave/CalendarLeaveTooltip'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { FilterSelect } from '../ui/FilterSelect'
import { fieldLabelClassName } from '../ui/form/fieldStyles'
import { Skeleton } from '../ui/Skeleton'
import { SortableHeader, type SortDirection } from '../ui/SortableHeader'
import {
  TABLE_AVAILABLE_SLOT,
  TABLE_CONTENT_SECTION,
} from '../ui/tableLayout'
import { APPROVALS_TABLE_ROW_HEIGHT_CLASS } from '../ui/tableStyles'
import { compareEmployeeNumber } from '../../utils/sort'
import {
  LEAVE_USAGE_FILTERS,
  QUARTER_MONTHS,
  formatLeaveDays,
  formatQuarterlyLeaveDateLabels,
  getLeaveUsageStatus,
  isQuarterAvailable,
  matchesLeaveUsageFilter,
  quarterOfMonth,
  quarterSelectLabel,
  quarterlyExcess,
  quarterlyReportedUsage,
  reportingToday,
  type CalendarQuarter,
  type LeaveUsageFilter,
  type LeaveUsageStatus,
  type QuarterlyLeaveDateEntry,
  type ReportingDate,
} from '../../utils/quarterlyLeaveSummary'

type QuarterlyAudience = 'admin' | 'team'

export type QuarterlyExportReady = {
  hasRows: boolean
  download: () => Promise<void>
}

type SortKey = 'number' | 'name' | 'total' | 'excess'

const FILTER_CONTROL_H = 'h-[2.375rem]'
const HEAD_CELL =
  'sticky top-0 z-20 border-b border-border bg-surface-muted py-3 font-bold uppercase tracking-wide'
const BODY_CELL = 'border-b border-border'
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

const QUARTERS: readonly CalendarQuarter[] = [1, 2, 3, 4]

const STATUS_CLASS: Record<LeaveUsageStatus, string> = {
  'Within Limit': 'bg-status-approved/10 text-status-approved',
  'For Monitoring': 'bg-status-pending-conversion/10 text-status-pending-conversion',
  'For Memo Review': 'bg-status-rejected/10 text-status-rejected',
}

const ROW_HIGHLIGHT: Partial<Record<LeaveUsageStatus, string>> = {
  'For Monitoring': 'bg-status-pending-conversion/5',
  'For Memo Review': 'bg-status-rejected/5',
}

type GroupChoice = {
  value: string
  label: string
}

type SourceRow = {
  employeeId: string
  employeeNumber: string
  employeeName: string
  groupKey: string
  groupLabel: string
  year: number
  monthlyLeaveUsage: Record<number, number>
  leaveDates: Record<number, QuarterlyLeaveDateEntry[]>
}

type QuarterlyRow = {
  employeeId: string
  employeeNumber: string
  employeeName: string
  group: string
  monthlyLeaveUsage: Record<number, number>
  months: [number, number, number]
  dateEntries: [
    QuarterlyLeaveDateEntry[],
    QuarterlyLeaveDateEntry[],
    QuarterlyLeaveDateEntry[],
  ]
  leaveDates: Record<number, QuarterlyLeaveDateEntry[]>
  total: number
  excess: number
  status: LeaveUsageStatus
}

function messageFromApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const body = error.body
    if (body && typeof body === 'object' && 'errors' in body) {
      const errors = (body as { errors: Record<string, string[]> }).errors
      const first = Object.values(errors).flat()[0]
      if (typeof first === 'string' && first.length > 0) return first
    }
    if (body && typeof body === 'object' && 'message' in body) {
      const message = (body as { message: unknown }).message
      if (typeof message === 'string' && message.trim()) return message
    }
    if (error.message) return error.message
  }
  return fallback
}

function sameNumbers(left: readonly number[], right: readonly number[]): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  )
}

function sameChoices(left: readonly GroupChoice[], right: readonly GroupChoice[]): boolean {
  return (
    left.length === right.length &&
    left.every(
      (choice, index) =>
        choice.value === right[index]?.value &&
        choice.label === right[index]?.label,
    )
  )
}

function groupChoice(
  group: { id: number; abbreviation: string | null; name: string | null } | null,
): GroupChoice {
  if (!group) return { value: 'NONE', label: 'No Group' }
  return {
    value: String(group.id),
    label: group.abbreviation?.trim() || group.name?.trim() || String(group.id),
  }
}

function daysFromApi(value: string): number {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return 0
  return Math.round(numeric * 100) / 100
}

function sourceRowsFromReport(report: QuarterlyLeaveUsageReport): SourceRow[] {
  return report.rows.map((row) => {
    const group = groupChoice(row.employee.group)
    const monthlyLeaveUsage: Record<number, number> = {}
    const leaveDates: Record<number, QuarterlyLeaveDateEntry[]> = {}
    for (const month of row.months) {
      monthlyLeaveUsage[month.month] = daysFromApi(month.days)
      leaveDates[month.month] = month.dates
    }
    return {
      employeeId: String(row.employee.id),
      employeeNumber: row.employee.employee_number,
      employeeName: row.employee.name,
      groupKey: group.value,
      groupLabel: group.label,
      year: report.year,
      monthlyLeaveUsage,
      leaveDates,
    }
  })
}

function groupChoicesFrom(rows: readonly SourceRow[]): GroupChoice[] {
  const labels = new Map<string, string>()
  for (const row of rows) {
    if (!labels.has(row.groupKey)) labels.set(row.groupKey, row.groupLabel)
  }
  return [...labels.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((left, right) => left.label.localeCompare(right.label))
}

function defaultYear(years: readonly number[], today: ReportingDate): number {
  if (years.includes(today.year)) return today.year
  return years[0] ?? today.year
}

function SummaryCard({
  label,
  value,
  valueClassName,
}: {
  label: string
  value: number
  valueClassName: string
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <p className="text-small text-text-gray">{label}</p>
      <p className={`text-h2 ${valueClassName}`}>{value}</p>
    </div>
  )
}

export function QuarterlyLeaveSummary({
  audience,
  hideGroupFilter = false,
  onPeriodChange,
  onExportReady,
}: {
  /** `admin` is every active employee. `team` is the approver roster, including every active employee when granted. */
  audience: QuarterlyAudience
  /** President view lists every P4 and has no group dropdown. */
  hideGroupFilter?: boolean
  /** Reports the year and quarter currently selected for export. */
  onPeriodChange?: (period: { year: number; quarter: CalendarQuarter }) => void
  /** Reports whether the filtered rows can be exported, and how to download them. */
  onExportReady?: (ready: QuarterlyExportReady) => void
}) {
  const today = useMemo(() => reportingToday(), [])
  const [year, setYear] = useState(() => reportingToday().year)
  const [quarter, setQuarter] = useState<CalendarQuarter>(() =>
    quarterOfMonth(reportingToday().month),
  )
  const quarterReady = isQuarterAvailable(year, quarter, today)
  const reportParams = quarterReady ? { year, quarter } : null
  const adminReport = useAdminQuarterlyLeaveUsage(
    audience === 'admin' ? reportParams : null,
  )
  const teamReport = useTeamQuarterlyLeaveUsage(
    audience === 'team' ? reportParams : null,
  )
  const report = audience === 'admin' ? adminReport : teamReport
  const [availableYears, setAvailableYears] = useState<number[]>(() => [
    reportingToday().year,
  ])
  const [groupChoices, setGroupChoices] = useState<GroupChoice[]>([])
  const [groupFilter, setGroupFilter] = useState('ALL')
  const [usageFilter, setUsageFilter] = useState<LeaveUsageFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const years = availableYears
  const selectedGroup = hideGroupFilter ? 'ALL' : groupFilter

  useEffect(() => {
    const next = report.data?.available_years
    if (!next || next.length === 0) return
    const sorted = [...next].sort((left, right) => right - left)
    setAvailableYears((current) => (sameNumbers(current, sorted) ? current : sorted))
  }, [report.data])

  useEffect(() => {
    if (!report.data) return
    const next = groupChoicesFrom(sourceRowsFromReport(report.data))
    setGroupChoices((current) => (sameChoices(current, next) ? current : next))
  }, [report.data])

  const groupOptions = useMemo(
    () => [{ value: 'ALL', label: 'All Groups' }, ...groupChoices],
    [groupChoices],
  )

  useEffect(() => {
    if (years.length > 0 && !years.includes(year)) {
      setYear(defaultYear(years, today))
    }
  }, [today, year, years])

  useEffect(() => {
    if (hideGroupFilter) {
      if (groupFilter !== 'ALL') setGroupFilter('ALL')
      return
    }
    if (!report.data) return
    if (
      groupFilter !== 'ALL' &&
      !groupOptions.some((option) => option.value === groupFilter)
    ) {
      setGroupFilter('ALL')
    }
  }, [groupFilter, groupOptions, hideGroupFilter, report.data])

  useEffect(() => {
    if (!isQuarterAvailable(year, quarter, today)) {
      setQuarter(quarterOfMonth(today.month))
    }
  }, [quarter, today, year])

  useEffect(() => {
    onPeriodChange?.({ year, quarter })
  }, [onPeriodChange, quarter, year])

  const liveRows = useMemo(
    () => (report.data ? sourceRowsFromReport(report.data) : []),
    [report.data],
  )
  const yearRows = useMemo(
    () => liveRows.filter((row) => row.year === year),
    [liveRows, year],
  )

  const periodRows = useMemo<QuarterlyRow[]>(() => {
    return yearRows
      .filter((row) => selectedGroup === 'ALL' || row.groupKey === selectedGroup)
      .map((row) => {
        const reported = quarterlyReportedUsage(row.monthlyLeaveUsage, quarter)
        const leaveDates: Record<number, QuarterlyLeaveDateEntry[]> = {}
        const dateEntries = QUARTER_MONTHS[quarter].map((month) => {
          const dates = row.leaveDates[month] ?? []
          leaveDates[month] = dates
          return dates
        }) as QuarterlyRow['dateEntries']
        return {
          employeeId: row.employeeId,
          employeeNumber: row.employeeNumber,
          employeeName: row.employeeName,
          group: row.groupLabel,
          monthlyLeaveUsage: row.monthlyLeaveUsage,
          months: reported.months,
          dateEntries,
          leaveDates,
          total: reported.total,
          excess: quarterlyExcess(reported.total),
          status: getLeaveUsageStatus(reported.total),
        }
      })
  }, [quarter, selectedGroup, yearRows])

  const summary = useMemo(
    () => ({
      total: periodRows.length,
      within: periodRows.filter((row) => row.status === 'Within Limit').length,
      warning: periodRows.filter((row) => row.status === 'For Monitoring').length,
      memo: periodRows.filter((row) => row.status === 'For Memo Review').length,
    }),
    [periodRows],
  )

  const tableRows = useMemo(() => {
    const filtered = periodRows.filter((row) =>
      matchesLeaveUsageFilter(row.total, usageFilter),
    )
    const direction = sortDirection === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      let result = 0
      if (sortKey === 'number') {
        result = compareEmployeeNumber(a.employeeNumber, b.employeeNumber)
      } else if (sortKey === 'name') {
        result = a.employeeName.localeCompare(b.employeeName)
      } else if (sortKey === 'total') {
        result = a.total - b.total
      } else {
        result = a.excess - b.excess
      }
      if (result === 0) result = a.employeeName.localeCompare(b.employeeName)
      return result * direction
    })
  }, [periodRows, sortDirection, sortKey, usageFilter])

  useLayoutEffect(() => {
    onExportReady?.({
      hasRows: tableRows.length > 0,
      download: () =>
        downloadQuarterlyLeaveSummaryExcel({
          rows: tableRows,
          year,
          quarter,
          groupFilter:
            selectedGroup === 'ALL'
              ? 'ALL'
              : (groupOptions.find((option) => option.value === selectedGroup)
                  ?.label ?? selectedGroup),
          leaveUsageFilter: usageFilter,
          audience,
          sampleData: false,
          today,
        }),
    })
  }, [
    audience,
    groupOptions,
    onExportReady,
    quarter,
    selectedGroup,
    tableRows,
    today,
    usageFilter,
    year,
  ])

  const monthNumbers = QUARTER_MONTHS[quarter]
  const quarterOptions = QUARTERS.map((item) => {
    const available = isQuarterAvailable(year, item, today)
    return {
      value: String(item) as `${CalendarQuarter}`,
      label: quarterSelectLabel(item, available),
      disabled: !available,
    }
  })
  const hasFutureQuarters = quarterOptions.some((option) => option.disabled)
  const quarterInProgress =
    year === today.year && quarter === quarterOfMonth(today.month)
  const reportLoading = quarterReady && report.isLoading
  const reportError =
    quarterReady && report.error != null && report.data == null
      ? report.error
      : undefined

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(key)
    setSortDirection('asc')
  }

  function handleReset() {
    setYear(defaultYear(years, today))
    setQuarter(quarterOfMonth(today.month))
    setGroupFilter('ALL')
    setUsageFilter('all')
  }

  return (
    <div className={TABLE_AVAILABLE_SLOT}>
      <section
        className={`${TABLE_CONTENT_SECTION} rounded-lg border border-border bg-surface`}
      >
        <div className="shrink-0 border-b border-border px-5 py-4">
        <div className="flex flex-wrap items-end gap-3">
        <div
          className={`grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 ${hideGroupFilter ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}
        >
          <div className="min-w-0">
            <span className={fieldLabelClassName}>Year</span>
            <FilterSelect
              label="Year"
              value={String(year)}
              onChange={(value) => setYear(Number(value))}
              options={years.map((item) => ({
                value: String(item),
                label: String(item),
              }))}
              selectHeight={FILTER_CONTROL_H}
            />
          </div>
          <div className="min-w-0">
            <span className={fieldLabelClassName}>Quarter</span>
            <FilterSelect
              label="Quarter"
              value={String(quarter) as `${CalendarQuarter}`}
              onChange={(value) => setQuarter(Number(value) as CalendarQuarter)}
              options={quarterOptions}
              selectHeight={FILTER_CONTROL_H}
            />
          </div>
          {hideGroupFilter ? null : (
            <div className="min-w-0">
              <span className={fieldLabelClassName}>Group</span>
              <FilterSelect
                label="Group"
                value={groupFilter}
                onChange={setGroupFilter}
                options={groupOptions}
                selectHeight={FILTER_CONTROL_H}
              />
            </div>
          )}
          <div className="min-w-0">
            <span className={fieldLabelClassName}>Leave Usage</span>
            <FilterSelect
              label="Leave Usage"
              value={usageFilter}
              onChange={setUsageFilter}
              options={LEAVE_USAGE_FILTERS.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
              selectHeight={FILTER_CONTROL_H}
            />
          </div>
        </div>
        <Button variant="secondary" onClick={handleReset}>
          Reset
        </Button>
        </div>
        {hasFutureQuarters ? (
          <p className="mt-3 text-small text-text-gray">
            Future quarters become available when their reporting period begins.
          </p>
        ) : null}
        </div>

        {reportError ? (
          <EmptyState
            variant="no-results"
            message={messageFromApiError(
              reportError,
              'Unable to load the quarterly leave report. Please try again.',
            )}
            className="min-h-0 flex-1"
          />
        ) : reportLoading ? (
          <div
            role="status"
            aria-label="Loading report"
            className="flex min-h-0 flex-1 flex-col gap-2 p-5"
          >
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-3/4" />
          </div>
        ) : (
        <>
        <div className="grid shrink-0 grid-cols-2 gap-3 border-b border-border px-5 py-4 lg:grid-cols-4">
        <SummaryCard
          label="Total Employees"
          value={summary.total}
          valueClassName="text-primary"
        />
        <SummaryCard
          label="Within Limit"
          value={summary.within}
          valueClassName="text-status-approved"
        />
        <SummaryCard
          label="For Monitoring"
          value={summary.warning}
          valueClassName="text-status-pending-conversion"
        />
        <SummaryCard
          label="For Memo Review"
          value={summary.memo}
          valueClassName="text-status-rejected"
        />
        </div>

        <div className="shrink-0 border-b border-border px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-h2 text-text-black">Quarterly Leave Usage</h2>
            {quarterInProgress ? (
              <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-small font-semibold text-primary">
                In Progress
              </span>
            ) : null}
          </div>
        </div>

          {tableRows.length === 0 ? (
            <EmptyState
              variant="no-results"
              message={
                yearRows.length === 0
                  ? 'No employees in this report.'
                  : 'No employees match the selected filters.'
              }
            />
          ) : (
            <div className="min-h-0 overflow-auto">
            <table className="w-full table-fixed border-separate border-spacing-0 text-left">
              <colgroup>
                <col className="w-[13%]" />
                <col className="w-[22%]" />
                <col className="w-[11%]" />
                <col className="w-[11%]" />
                <col className="w-[11%]" />
                <col className="w-[10%]" />
                <col className="w-[10%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead>
                <tr className="h-11 text-small text-text-gray">
                  <th className={`${HEAD_CELL} px-4 whitespace-nowrap`}>
                    <SortableHeader
                      label="Employee No."
                      active={sortKey === 'number'}
                      direction={sortDirection}
                      onToggle={() => toggleSort('number')}
                    />
                  </th>
                  <th className={`${HEAD_CELL} px-4`}>
                    <SortableHeader
                      label="Employee"
                      active={sortKey === 'name'}
                      direction={sortDirection}
                      onToggle={() => toggleSort('name')}
                    />
                  </th>
                  {monthNumbers.map((month) => (
                    <th key={month} className={`${HEAD_CELL} px-3 text-center`}>
                      {MONTH_SHORT[month - 1]}
                    </th>
                  ))}
                  <th className={`${HEAD_CELL} px-3 text-center`}>
                    <SortableHeader
                      label="Total"
                      active={sortKey === 'total'}
                      direction={sortDirection}
                      onToggle={() => toggleSort('total')}
                      align="center"
                    />
                  </th>
                  <th className={`${HEAD_CELL} px-3 text-center`}>
                    <SortableHeader
                      label="Excess"
                      active={sortKey === 'excess'}
                      direction={sortDirection}
                      onToggle={() => toggleSort('excess')}
                      align="center"
                    />
                  </th>
                  <th className={`${HEAD_CELL} px-3 text-center whitespace-nowrap`}>
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => (
                  <tr
                    key={row.employeeId}
                    className={`${APPROVALS_TABLE_ROW_HEIGHT_CLASS} last:[&>td]:border-b-0 ${usageFilter === 'all' ? (ROW_HIGHLIGHT[row.status] ?? '') : ''}`}
                  >
                    <td
                      className={`${BODY_CELL} px-4 text-body whitespace-nowrap text-text-black`}
                    >
                      {row.employeeNumber}
                    </td>
                    <td
                      className={`${BODY_CELL} px-4 text-body font-medium text-text-black`}
                    >
                      {row.employeeName}
                    </td>
                    {row.months.map((days, index) => {
                      const value = <span>{formatLeaveDays(days)}</span>
                      const dateLabels = formatQuarterlyLeaveDateLabels(
                        row.dateEntries[index],
                      )
                      return (
                        <td
                          key={`${row.employeeId}-${monthNumbers[index]}`}
                          className={`${BODY_CELL} px-3 text-center text-body text-text-black`}
                        >
                          {days > 0 && dateLabels.length > 0 ? (
                            <CalendarLeaveTooltip
                              triggerClassName="w-full text-center"
                              lines={dateLabels.map((label) => ({
                                icon: 'date' as const,
                                label,
                              }))}
                            >
                              {value}
                            </CalendarLeaveTooltip>
                          ) : (
                            <div className="w-full text-center">{value}</div>
                          )}
                        </td>
                      )
                    })}
                    <td
                      className={`${BODY_CELL} px-3 text-center text-body text-text-black`}
                    >
                      {formatLeaveDays(row.total)}
                    </td>
                    <td
                      className={`${BODY_CELL} px-3 text-center text-body ${row.excess >= 1 ? 'font-semibold text-status-rejected' : 'text-text-black'}`}
                    >
                      {formatLeaveDays(row.excess)}
                    </td>
                    <td className={`${BODY_CELL} px-3 text-center whitespace-nowrap`}>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-small font-semibold whitespace-nowrap ${STATUS_CLASS[row.status]}`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </>
        )}
      </section>
    </div>
  )
}
