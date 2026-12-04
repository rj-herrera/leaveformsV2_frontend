import type { Cell, Fill, Workbook, Worksheet } from 'exceljs'
import JSZip from 'jszip'
import {
  LEAVE_USAGE_FILTERS,
  QUARTER_MONTHS,
  QUARTERLY_LEAVE_LIMIT,
  formatExcelLeaveDates,
  formatExcelSampleLeaveDates,
  getLeaveUsageStatus,
  isQuarterAvailable,
  quarterOfMonth,
  quarterlyExcess,
  quarterlyReportedUsage,
  reportingToday,
  sampleLeaveDateParts,
  type CalendarQuarter,
  type LeaveUsageFilter,
  type LeaveUsageStatus,
  type QuarterlyLeaveDateEntry,
  type ReportingDate,
} from './quarterlyLeaveSummary'

const TEXT = 'FF212529'
const GRAY = 'FF6C757D'
const BORDER = 'FFD9DDE5'
const HEADER_BG = 'FFF4F5F7'
const PRIMARY = 'FF009688'
const GREEN = 'FF28A745'
const AMBER = 'FFFD7E14'
const RED = 'FFDC3545'

const MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const EM_DASH = '\u2014'
const LAST_COL = 11
const MEMO_DAYS = 10

const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

const LEAVE_DATE_COLUMN_WIDTH = 20
const COLUMN_WIDTHS = [
  18,
  28,
  12,
  LEAVE_DATE_COLUMN_WIDTH,
  12,
  LEAVE_DATE_COLUMN_WIDTH,
  12,
  LEAVE_DATE_COLUMN_WIDTH,
  12,
  12,
  22,
]

const USAGE_FILE_SUFFIX: Record<LeaveUsageFilter, string> = {
  all: '',
  excess: '_Excess',
  within: '_WithinLimit',
  warning: '_ForMonitoring',
  memo: '_MemoReview',
}

const thin = {
  style: 'thin' as const,
  color: { argb: BORDER },
}

const borders = {
  top: thin,
  left: thin,
  bottom: thin,
  right: thin,
}

const STATUS_STYLE: Record<LeaveUsageStatus, { fill: string; font: string }> = {
  'Within Limit': { fill: mixOnWhite('#28A745', 0.15), font: GREEN },
  'For Monitoring': { fill: mixOnWhite('#FD7E14', 0.15), font: AMBER },
  'For Memo Review': { fill: mixOnWhite('#DC3545', 0.15), font: RED },
}

const MONTH_HEADER_FILL = mixOnWhite('#009688', 0.18)

export type QuarterlyLeaveExportRow = {
  employeeId: string
  employeeNumber: string
  employeeName: string
  group: string
  monthlyLeaveUsage: Readonly<Record<number, number>>
  /** Recorded dates by calendar month. Omitted rows use sample dates. */
  leaveDates?: Readonly<Record<number, readonly QuarterlyLeaveDateEntry[]>>
}

export type QuarterlyLeaveExportRequest = {
  /** Filtered, sorted rows already limited to the audience. */
  rows: readonly QuarterlyLeaveExportRow[]
  year: number
  quarter: CalendarQuarter
  /** `ALL` or one group name from the rows. */
  groupFilter: string
  leaveUsageFilter: LeaveUsageFilter
  /** Audience already applied to `rows`. Recorded on the workbook. */
  audience: 'admin' | 'team'
  /** Sample workbooks add `_SAMPLE` and describe the dates as illustrative. */
  sampleData: boolean
  /** Reporting date used for future months. Defaults to today in Manila. */
  today?: ReportingDate
}

type PreparedRow = QuarterlyLeaveExportRow & {
  months: [number | null, number | null, number | null]
  total: number
  excess: number
  status: LeaveUsageStatus
}

type UsageCounts = {
  total: number
  within: number
  warning: number
  memo: number
}

type Intro = {
  groupLabel: string
  leaveUsageLabel: string
  periodLine: string
  generatedLabel: string
  inProgress: boolean
  asOfLabel: string
  counts: UsageCounts
}

function mixOnWhite(hex: string, opacity: number): string {
  const n = hex.replace('#', '')
  const r = Number.parseInt(n.slice(0, 2), 16)
  const g = Number.parseInt(n.slice(2, 4), 16)
  const b = Number.parseInt(n.slice(4, 6), 16)
  const mix = (channel: number) =>
    Math.round(channel * opacity + 255 * (1 - opacity))
  const toHex = (channel: number) =>
    mix(channel).toString(16).padStart(2, '0').toUpperCase()
  return `FF${toHex(r)}${toHex(g)}${toHex(b)}`
}

function roundDays(value: number): number {
  return Math.round(value * 100) / 100
}

function solidFill(argb: string): Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb } }
}

function applyBase(
  cell: Cell,
  opts?: {
    fill?: string
    bold?: boolean
    color?: string
    align?: 'left' | 'center'
  },
) {
  cell.font = {
    name: 'Calibri',
    size: 10,
    bold: opts?.bold ?? false,
    color: { argb: opts?.color ?? TEXT },
  }
  cell.border = borders
  cell.alignment = {
    vertical: 'middle',
    horizontal: opts?.align ?? 'center',
    wrapText: true,
  }
  if (opts?.fill) cell.fill = solidFill(opts.fill)
}

function formatLongDate(date: ReportingDate): string {
  const month = MONTH_LONG[date.month - 1] ?? 'Month'
  return `${month} ${date.day}, ${date.year}`
}

function quarterPeriodLine(year: number, quarter: CalendarQuarter): string {
  const months = QUARTER_MONTHS[quarter]
  const start = MONTH_LONG[months[0] - 1] ?? 'Month'
  const end = MONTH_LONG[months[2] - 1] ?? 'Month'
  return `${start} \u2013 ${end} ${year} | Q${quarter} ${year}`
}

function leaveUsageLabel(filter: LeaveUsageFilter): string {
  return (
    LEAVE_USAGE_FILTERS.find((item) => item.value === filter)?.label ??
    'All Employees'
  )
}

function sanitizedToken(value: string): string {
  const cleaned = value
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.length > 0 ? cleaned : 'Group'
}

/** `{GROUP}_{YEAR}_Quarter{N}[_filter]_SAMPLE.xlsx` */
export function quarterlyLeaveExportFilename(
  input: Pick<
    QuarterlyLeaveExportRequest,
    'year' | 'quarter' | 'groupFilter' | 'leaveUsageFilter' | 'sampleData'
  >,
): string {
  const group =
    input.groupFilter === 'ALL' ? 'ALL' : sanitizedToken(input.groupFilter)
  const sample = input.sampleData ? '_SAMPLE' : ''
  return `${group}_${input.year}_Quarter${input.quarter}${USAGE_FILE_SUFFIX[input.leaveUsageFilter]}${sample}.xlsx`
}

function uniqueSheetName(raw: string, used: Set<string>): string {
  let base = raw
    .replace(/[\\/*?:[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim()
  if (!base) base = 'Group'
  if (base.length > 31) base = base.slice(0, 31).trim()
  let name = base || 'Group'
  let copy = 2
  while (used.has(name.toLowerCase())) {
    const suffix = ` (${copy})`
    name = `${(base || 'Group').slice(0, 31 - suffix.length).trim()}${suffix}`
    copy += 1
  }
  used.add(name.toLowerCase())
  return name
}

function prepareRow(
  row: QuarterlyLeaveExportRow,
  quarter: CalendarQuarter,
): PreparedRow {
  const reported = quarterlyReportedUsage(row.monthlyLeaveUsage, quarter)
  return {
    ...row,
    months: reported.months,
    total: reported.total,
    excess: quarterlyExcess(reported.total),
    status: getLeaveUsageStatus(reported.total),
  }
}

function usageCounts(rows: readonly PreparedRow[]): UsageCounts {
  let within = 0
  let warning = 0
  let memo = 0
  for (const row of rows) {
    if (row.status === 'Within Limit') within += 1
    else if (row.status === 'For Monitoring') warning += 1
    else memo += 1
  }
  return { total: rows.length, within, warning, memo }
}

function writeLine(
  sheet: Worksheet,
  row: number,
  columnCount: number,
  text: string,
  font?: { bold?: boolean; color?: string; size?: number },
) {
  sheet.mergeCells(row, 1, row, columnCount)
  const cell = sheet.getCell(row, 1)
  cell.value = text
  cell.font = {
    name: 'Calibri',
    size: font?.size ?? 11,
    bold: font?.bold ?? false,
    color: { argb: font?.color ?? TEXT },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false }
  sheet.getRow(row).height = 18
}

function writeIntro(sheet: Worksheet, columnCount: number, intro: Intro): number {
  sheet.mergeCells(1, 1, 1, columnCount)
  const title = sheet.getCell(1, 1)
  title.value = 'Quarterly Leave Summary'
  title.font = {
    name: 'Calibri',
    size: 16,
    bold: true,
    color: { argb: PRIMARY },
  }
  title.alignment = { vertical: 'middle', horizontal: 'left' }
  sheet.getRow(1).height = 24

  writeLine(sheet, 2, columnCount, intro.periodLine, { color: GRAY })
  writeLine(sheet, 3, columnCount, `Group: ${intro.groupLabel}`)
  writeLine(sheet, 4, columnCount, `Leave Usage: ${intro.leaveUsageLabel}`)
  writeLine(sheet, 5, columnCount, `Generated: ${intro.generatedLabel}`)

  let row = 6
  if (intro.inProgress) {
    writeLine(
      sheet,
      row,
      columnCount,
      `In Progress \u00b7 As of ${intro.asOfLabel}`,
      { bold: true, color: PRIMARY },
    )
    row += 1
  }

  const labels: { label: string; value: number; color: string }[] = [
    { label: 'Total Employees', value: intro.counts.total, color: PRIMARY },
    { label: 'Within Limit', value: intro.counts.within, color: GREEN },
    { label: 'For Monitoring', value: intro.counts.warning, color: AMBER },
    {
      label: 'For Memo Review',
      value: intro.counts.memo,
      color: RED,
    },
  ]
  labels.forEach((item, index) => {
    const labelCell = sheet.getCell(row, index + 1)
    labelCell.value = item.label
    applyBase(labelCell, { fill: HEADER_BG, bold: true, color: GRAY })
    const valueCell = sheet.getCell(row + 1, index + 1)
    valueCell.value = item.value
    valueCell.numFmt = 'General'
    applyBase(valueCell, { bold: true, color: item.color })
  })
  sheet.getRow(row).height = 32
  sheet.getRow(row + 1).height = 20

  return row + 3
}

function dateList(
  row: PreparedRow,
  year: number,
  month: number,
  days: number | null,
): string {
  if (days === null || days <= 0) return EM_DASH
  if (row.leaveDates) {
    const recorded = formatExcelLeaveDates(row.leaveDates[month] ?? [])
    return recorded.length > 0 ? recorded : EM_DASH
  }
  const parts = sampleLeaveDateParts(row.employeeId, year, month, days)
  if (parts.length === 0) return EM_DASH
  return formatExcelSampleLeaveDates(parts)
}

function writeGroupTable(
  sheet: Worksheet,
  rows: readonly PreparedRow[],
  year: number,
  quarter: CalendarQuarter,
  headerTop: number,
) {
  const months = QUARTER_MONTHS[quarter]
  const headerBottom = headerTop + 1
  const firstDataRow = headerBottom + 1
  const monthNames = months.map(
    (month) => MONTH_LONG[month - 1] ?? 'Month',
  )

  const vertical = [1, 2, 9, 10, 11]
  const verticalLabels = [
    'Employee No.',
    'Employee Name',
    'Total',
    'Excess',
    'Status',
  ]
  vertical.forEach((column, index) => {
    for (let cursor = headerTop; cursor <= headerBottom; cursor += 1) {
      applyBase(sheet.getCell(cursor, column), {
        fill: HEADER_BG,
        bold: true,
        color: GRAY,
        align: column <= 2 ? 'left' : 'center',
      })
    }
    sheet.mergeCells(headerTop, column, headerBottom, column)
    sheet.getCell(headerTop, column).value = verticalLabels[index]
  })

  monthNames.forEach((name, index) => {
    const start = 3 + index * 2
    applyBase(sheet.getCell(headerTop, start), {
      fill: MONTH_HEADER_FILL,
      bold: true,
      color: PRIMARY,
    })
    applyBase(sheet.getCell(headerTop, start + 1), {
      fill: MONTH_HEADER_FILL,
      bold: true,
      color: PRIMARY,
    })
    sheet.mergeCells(headerTop, start, headerTop, start + 1)
    sheet.getCell(headerTop, start).value = name
    applyBase(sheet.getCell(headerBottom, start), {
      fill: HEADER_BG,
      bold: true,
      color: GRAY,
    })
    sheet.getCell(headerBottom, start).value = 'Days'
    applyBase(sheet.getCell(headerBottom, start + 1), {
      fill: HEADER_BG,
      bold: true,
      color: GRAY,
    })
    sheet.getCell(headerBottom, start + 1).value = 'Leave Dates'
  })
  sheet.getRow(headerTop).height = 22
  sheet.getRow(headerBottom).height = 22

  rows.forEach((row, index) => {
    const excelRow = firstDataRow + index
    const line = sheet.getRow(excelRow)
    const dateLists = row.months.map((days, monthIndex) =>
      dateList(row, year, months[monthIndex] ?? 1, days),
    )

    const numberCell = line.getCell(1)
    numberCell.value = row.employeeNumber
    numberCell.numFmt = '@'
    applyBase(numberCell, { align: 'left' })

    const nameCell = line.getCell(2)
    nameCell.value = row.employeeName
    applyBase(nameCell, { align: 'left' })

    row.months.forEach((days, monthIndex) => {
      const daysCell = line.getCell(3 + monthIndex * 2)
      const datesCell = line.getCell(4 + monthIndex * 2)
      if (days === null) {
        daysCell.value = EM_DASH
        daysCell.numFmt = '@'
      } else {
        daysCell.value = days
        daysCell.numFmt = 'General'
      }
      applyBase(daysCell)
      datesCell.value = dateLists[monthIndex]
      datesCell.numFmt = '@'
      applyBase(datesCell, { align: 'left' })
    })

    const totalCell = line.getCell(9)
    totalCell.value = {
      formula: `SUM(C${excelRow},E${excelRow},G${excelRow})`,
      result: row.total,
    }
    totalCell.numFmt = 'General'
    applyBase(totalCell, { bold: true })

    const excessCell = line.getCell(10)
    excessCell.value = {
      formula: `MAX(0,I${excelRow}-${QUARTERLY_LEAVE_LIMIT})`,
      result: row.excess,
    }
    excessCell.numFmt = 'General'
    applyBase(excessCell, {
      bold: row.excess >= 1,
      color: row.excess >= 1 ? RED : TEXT,
    })

    const status = STATUS_STYLE[row.status]
    const statusCell = line.getCell(11)
    statusCell.value = {
      formula: `IF(I${excelRow}>=${MEMO_DAYS},"For Memo Review",IF(I${excelRow}>${QUARTERLY_LEAVE_LIMIT},"For Monitoring","Within Limit"))`,
      result: row.status,
    }
    applyBase(statusCell, { fill: status.fill, bold: true, color: status.font })

    line.height = heightForDateLists(dateLists)
  })

  const totalRow = firstDataRow + rows.length
  const lastData = totalRow - 1
  for (let column = 1; column <= LAST_COL; column += 1) {
    applyBase(sheet.getCell(totalRow, column), {
      fill: HEADER_BG,
      bold: true,
      align: column <= 2 ? 'left' : 'center',
    })
  }
  sheet.getCell(totalRow, 1).value = 'Total'

  const dayTotals = [0, 1, 2].map((monthIndex) =>
    roundDays(
      rows.reduce((sum, row) => sum + (row.months[monthIndex] ?? 0), 0),
    ),
  )
  const totalColumns = [
    { column: 3, letter: 'C', result: dayTotals[0] ?? 0 },
    { column: 5, letter: 'E', result: dayTotals[1] ?? 0 },
    { column: 7, letter: 'G', result: dayTotals[2] ?? 0 },
    {
      column: 9,
      letter: 'I',
      result: roundDays(rows.reduce((sum, row) => sum + row.total, 0)),
    },
    {
      column: 10,
      letter: 'J',
      result: roundDays(rows.reduce((sum, row) => sum + row.excess, 0)),
    },
  ]
  totalColumns.forEach((item) => {
    const cell = sheet.getCell(totalRow, item.column)
    cell.value = {
      formula: `SUM(${item.letter}${firstDataRow}:${item.letter}${lastData})`,
      result: item.result,
    }
    cell.numFmt = 'General'
    applyBase(cell, { fill: HEADER_BG, bold: true })
  })
  sheet.getRow(totalRow).height = 20

  sheet.views = [
    {
      state: 'frozen',
      xSplit: 2,
      ySplit: headerBottom,
      showGridLines: false,
    },
  ]
  sheet.pageSetup = {
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
    printTitlesRow: `${headerTop}:${headerBottom}`,
  }
  COLUMN_WIDTHS.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width
  })
}

function heightForDateLists(lists: readonly string[]): number {
  const longest = lists.reduce((max, list) => Math.max(max, list.length), 0)
  const charsPerLine = Math.max(8, LEAVE_DATE_COLUMN_WIDTH - 2)
  const lines = Math.max(1, Math.ceil(longest / charsPerLine))
  return Math.min(18 + (lines - 1) * 15, 96)
}

function introFor(
  groupLabel: string,
  rows: readonly PreparedRow[],
  request: QuarterlyLeaveExportRequest,
  today: ReportingDate,
): Intro {
  return {
    groupLabel,
    leaveUsageLabel: leaveUsageLabel(request.leaveUsageFilter),
    periodLine: quarterPeriodLine(request.year, request.quarter),
    generatedLabel: formatLongDate(today),
    inProgress:
      request.year === today.year &&
      request.quarter === quarterOfMonth(today.month),
    asOfLabel: formatLongDate(today),
    counts: usageCounts(rows),
  }
}

function writeSummarySheet(
  sheet: Worksheet,
  groups: readonly { name: string; rows: readonly PreparedRow[] }[],
  request: QuarterlyLeaveExportRequest,
  today: ReportingDate,
  allRows: readonly PreparedRow[],
) {
  const columnCount = 5
  const headerRow = writeIntro(
    sheet,
    columnCount,
    introFor('All Groups', allRows, request, today),
  )
  const headers = [
    'Group',
    'Total Employees',
    'Within Limit',
    'For Monitoring',
    'For Memo Review',
  ]
  headers.forEach((label, index) => {
    const cell = sheet.getCell(headerRow, index + 1)
    cell.value = label
    applyBase(cell, {
      fill: HEADER_BG,
      bold: true,
      color: GRAY,
      align: index === 0 ? 'left' : 'center',
    })
  })
  sheet.getRow(headerRow).height = 22

  groups.forEach((group, index) => {
    const rowNumber = headerRow + 1 + index
    const counts = usageCounts(group.rows)
    const values = [
      group.name,
      counts.total,
      counts.within,
      counts.warning,
      counts.memo,
    ]
    values.forEach((value, column) => {
      const cell = sheet.getCell(rowNumber, column + 1)
      cell.value = value
      if (typeof value === 'number') cell.numFmt = 'General'
      applyBase(cell, { align: column === 0 ? 'left' : 'center' })
    })
    sheet.getRow(rowNumber).height = 20
  })

  const first = headerRow + 1
  const last = headerRow + groups.length
  const totalRow = last + 1
  const grand = usageCounts(allRows)
  const grandValues = [grand.total, grand.within, grand.warning, grand.memo]
  applyBase(sheet.getCell(totalRow, 1), {
    fill: HEADER_BG,
    bold: true,
    align: 'left',
  })
  sheet.getCell(totalRow, 1).value = 'Total'
  grandValues.forEach((result, index) => {
    const column = index + 2
    const letter = String.fromCharCode(65 + index + 1)
    const cell = sheet.getCell(totalRow, column)
    cell.value = {
      formula: `SUM(${letter}${first}:${letter}${last})`,
      result,
    }
    cell.numFmt = 'General'
    applyBase(cell, { fill: HEADER_BG, bold: true })
  })
  sheet.getRow(totalRow).height = 20

  sheet.views = [
    {
      state: 'frozen',
      xSplit: 1,
      ySplit: headerRow,
      showGridLines: false,
    },
  ]
  sheet.pageSetup = {
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
    printTitlesRow: `${headerRow}:${headerRow}`,
  }
  ;[28, 20, 18, 20, 22].forEach((width, index) => {
    sheet.getColumn(index + 1).width = width
  })
}

function groupSheets(
  rows: readonly PreparedRow[],
): { name: string; rows: PreparedRow[] }[] {
  const names = [...new Set(rows.map((row) => row.group))].sort((a, b) =>
    a.localeCompare(b),
  )
  return names.map((name) => ({
    name,
    rows: rows.filter((row) => row.group === name),
  }))
}

async function loadWorkbook(): Promise<Workbook> {
  const exceljs = await import('exceljs')
  const Ctor =
    exceljs.Workbook ??
    (exceljs as { default?: { Workbook?: typeof exceljs.Workbook } }).default
      ?.Workbook
  if (!Ctor) {
    throw new Error('ExcelJS failed to load')
  }
  return new Ctor()
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export async function buildQuarterlyLeaveSummaryWorkbook(
  input: QuarterlyLeaveExportRequest,
): Promise<{ workbook: Workbook; filename: string }> {
  const today = input.today ?? reportingToday()
  if (!isQuarterAvailable(input.year, input.quarter, today)) {
    throw new Error('This quarter is not available for export.')
  }
  if (input.rows.length === 0) {
    throw new Error('No employees match the selected filters.')
  }

  const rows = input.rows.map((row) =>
    prepareRow(row, input.quarter),
  )
  const workbook = await loadWorkbook()
  workbook.creator = 'Leave Forms'
  workbook.created = new Date()
  workbook.subject = input.sampleData
    ? input.audience === 'admin'
      ? 'Quarterly leave summary for all sample employees'
      : 'Quarterly leave summary for the team sample'
    : 'Quarterly vacation leave usage'
  workbook.description = input.sampleData
    ? 'Sample quarterly leave summary. Dates are illustrative.'
    : 'Vacation leave days and dates for the selected quarter.'
  workbook.calcProperties.fullCalcOnLoad = true

  const used = new Set<string>()
  if (input.groupFilter === 'ALL') {
    const groups = groupSheets(rows)
    const summary = workbook.addWorksheet(uniqueSheetName('Summary', used))
    writeSummarySheet(summary, groups, input, today, rows)
    groups.forEach((group) => {
      const sheet = workbook.addWorksheet(uniqueSheetName(group.name, used))
      const headerTop = writeIntro(
        sheet,
        LAST_COL,
        introFor(group.name, group.rows, input, today),
      )
      writeGroupTable(sheet, group.rows, input.year, input.quarter, headerTop)
    })
  } else {
    const sheet = workbook.addWorksheet(
      uniqueSheetName(input.groupFilter, used),
    )
    const headerTop = writeIntro(
      sheet,
      LAST_COL,
      introFor(input.groupFilter, rows, input, today),
    )
    writeGroupTable(sheet, rows, input.year, input.quarter, headerTop)
  }

  return {
    workbook,
    filename: quarterlyLeaveExportFilename(input),
  }
}

/**
 * Leave dates are stored as text so leading zeros stay intact (`01, 02, 31`).
 * Excel still flags that text as a two-digit-year date, and employee numbers
 * stored as text get the same kind of green triangle. These checks are not
 * real workbook errors.
 */
function hideTextWarnings(xml: string): string {
  if (xml.includes('<ignoredErrors>')) return xml
  const block =
    '<ignoredErrors><ignoredError sqref="A1:K500" twoDigitTextYear="1" numberStoredAsText="1"/></ignoredErrors>'
  const markers = [
    '<drawing',
    '<legacyDrawing',
    '<picture',
    '<tableParts',
    '<extLst',
    '</worksheet>',
  ]
  let insertAt = xml.length
  for (const marker of markers) {
    const index = xml.indexOf(marker)
    if (index !== -1 && index < insertAt) insertAt = index
  }
  return xml.slice(0, insertAt) + block + xml.slice(insertAt)
}

async function withoutExcelTextWarnings(
  buffer: ArrayBuffer | Uint8Array,
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(buffer)
  const sheets = Object.keys(zip.files).filter((name) =>
    /^xl\/worksheets\/sheet\d+\.xml$/.test(name),
  )
  await Promise.all(
    sheets.map(async (name) => {
      const file = zip.file(name)
      if (!file) return
      zip.file(name, hideTextWarnings(await file.async('string')))
    }),
  )
  return zip.generateAsync({ type: 'uint8array' })
}

export async function downloadQuarterlyLeaveSummaryExcel(
  input: QuarterlyLeaveExportRequest,
): Promise<void> {
  const { workbook, filename } = await buildQuarterlyLeaveSummaryWorkbook(input)
  const buffer = await workbook.xlsx.writeBuffer()
  const bytes = await withoutExcelTextWarnings(
    buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer),
  )
  const blob = new Blob(
    [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
    { type: MIME },
  )
  downloadBlob(blob, filename)
}
