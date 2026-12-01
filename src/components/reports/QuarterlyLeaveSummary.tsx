import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { CalendarLeaveTooltip } from '../leave/CalendarLeaveTooltip'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { FilterSelect } from '../ui/FilterSelect'
import { fieldLabelClassName } from '../ui/form/fieldStyles'
import { SortableHeader, type SortDirection } from '../ui/SortableHeader'
import {
  TABLE_AVAILABLE_SLOT,
  TABLE_CONTENT_SECTION,
} from '../ui/tableLayout'
import { APPROVALS_TABLE_ROW_HEIGHT_CLASS } from '../ui/tableStyles'
import {
  QUARTERLY_LEAVE_SUMMARY_GROUPS,
  QUARTERLY_LEAVE_SUMMARY_MOCK,
  type QuarterlyLeaveSummaryGroup,
} from '../../mocks/quarterlyLeaveSummary'
import { downloadQuarterlyLeaveSummaryExcel } from '../../utils/exportQuarterlyLeaveSummaryExcel'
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
  sampleLeaveDateParts,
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
  total: number
  excess: number
  status: LeaveUsageStatus
}

function defaultYear(years: readonly number[], today: ReportingDate): number {
  if (years.includes(today.year)) return today.year
  return years[0] ?? today.year
}

function sampleDateEntries(
  employeeId: string,
  year: number,
  month: number,
  days: number,
): QuarterlyLeaveDateEntry[] {
  return sampleLeaveDateParts(employeeId, year, month, days).map((part) => ({
    date: `${year}-${String(month).padStart(2, '0')}-${String(part.day).padStart(2, '0')}`,
    days: part.half ? '0.50' : '1.00',
    half: part.session === 'PM' ? 'pm' : part.half ? 'am' : null,
  }))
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
  onPeriodChange,
  onExportReady,
}: {
  /** `admin` is the full sample set. `team` is the demonstration subset. */
  audience: QuarterlyAudience
  /** Reports the year and quarter currently selected for export. */
  onPeriodChange?: (period: { year: number; quarter: CalendarQuarter }) => void
  /** Reports whether the filtered rows can be exported, and how to download them. */
  onExportReady?: (ready: QuarterlyExportReady) => void
}) {
  const today = useMemo(() => reportingToday(), [])
  const scopedRecords = useMemo(
    () =>
      audience === 'admin'
        ? QUARTERLY_LEAVE_SUMMARY_MOCK
        : QUARTERLY_LEAVE_SUMMARY_MOCK.filter((row) => row.teamVisible),
    [audience],
  )
  const years = useMemo(
    () =>
      [...new Set(scopedRecords.map((row) => row.year))]
        .filter((item) => item <= today.year)
        .sort((left, right) => right - left),
    [scopedRecords, today.year],
  )
  const [year, setYear] = useState(() =>
    defaultYear(
      [...new Set(QUARTERLY_LEAVE_SUMMARY_MOCK.map((row) => row.year))].sort(
        (left, right) => right - left,
      ),
      reportingToday(),
    ),
  )
  const [quarter, setQuarter] = useState<CalendarQuarter>(() =>
    quarterOfMonth(reportingToday().month),
  )
  const [groupFilter, setGroupFilter] = useState<'ALL' | QuarterlyLeaveSummaryGroup>(
    'ALL',
  )
  const [usageFilter, setUsageFilter] = useState<LeaveUsageFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  const groupOptions = useMemo(
    () => [
      { value: 'ALL' as const, label: 'All Groups' },
      ...QUARTERLY_LEAVE_SUMMARY_GROUPS.filter((group) =>
        scopedRecords.some((row) => row.group === group),
      ).map((group) => ({ value: group, label: group })),
    ],
    [scopedRecords],
  )

  useEffect(() => {
    if (!isQuarterAvailable(year, quarter, today)) {
      setQuarter(quarterOfMonth(today.month))
    }
  }, [quarter, today, year])

  useEffect(() => {
    onPeriodChange?.({ year, quarter })
  }, [onPeriodChange, quarter, year])

  const yearRows = useMemo(
    () => scopedRecords.filter((row) => row.year === year),
    [scopedRecords, year],
  )

  const periodRows = useMemo<QuarterlyRow[]>(() => {
    return yearRows
      .filter((row) => groupFilter === 'ALL' || row.group === groupFilter)
      .map((row) => {
        const reported = quarterlyReportedUsage(row.monthlyLeaveUsage, quarter)
        const dateEntries = QUARTER_MONTHS[quarter].map((month, index) =>
          sampleDateEntries(
            row.employeeId,
            year,
            month,
            reported.months[index] ?? 0,
          ),
        ) as QuarterlyRow['dateEntries']
        return {
          employeeId: row.employeeId,
          employeeNumber: row.employeeNumber,
          employeeName: row.employeeName,
          group: row.group,
          monthlyLeaveUsage: row.monthlyLeaveUsage,
          months: reported.months,
          dateEntries,
          total: reported.total,
          excess: quarterlyExcess(reported.total),
          status: getLeaveUsageStatus(reported.total),
        }
      })
  }, [groupFilter, quarter, year, yearRows])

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
            groupFilter === 'ALL'
              ? 'ALL'
              : (groupOptions.find((option) => option.value === groupFilter)
                  ?.label ?? groupFilter),
          leaveUsageFilter: usageFilter,
          audience,
          sampleData: true,
          today,
        }),
    })
  }, [
    audience,
    groupFilter,
    groupOptions,
    onExportReady,
    quarter,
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
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
      </section>
    </div>
  )
}
