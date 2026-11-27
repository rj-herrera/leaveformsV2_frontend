import { apiGetData } from './axios-client'
import type { QuarterlyLeaveUsageReport } from './types'

export type ListQuarterlyLeaveUsageParams = {
  year: number
  quarter: number
}

/** GET /admin/reports/quarterly-leave-usage — VL days by month (admin only). */
export async function getAdminQuarterlyLeaveUsage(
  params: ListQuarterlyLeaveUsageParams,
): Promise<QuarterlyLeaveUsageReport> {
  return apiGetData<QuarterlyLeaveUsageReport>(
    '/admin/reports/quarterly-leave-usage',
    { params },
  )
}
