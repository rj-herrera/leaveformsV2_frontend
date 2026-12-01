import type { AdminEmployeeRef } from './leave'

export type QuarterlyLeaveUsageHalf = 'am' | 'pm'

export type QuarterlyLeaveUsageDate = {
  date: string
  days: string
  half: QuarterlyLeaveUsageHalf | null
}

export type QuarterlyLeaveUsageMonth = {
  month: number
  days: string
  dates: QuarterlyLeaveUsageDate[]
}

export type QuarterlyLeaveUsageRow = {
  employee: AdminEmployeeRef
  months: QuarterlyLeaveUsageMonth[]
}

/** Single JsonResource from the quarterly leave usage report. */
export type QuarterlyLeaveUsageReport = {
  year: number
  quarter: number
  period: {
    start_date: string
    end_date: string
  }
  cap_days: string
  available_years: number[]
  generated_at: string
  employee_count: number
  rows: QuarterlyLeaveUsageRow[]
}
