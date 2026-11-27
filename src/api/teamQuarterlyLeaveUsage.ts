import { apiGetData } from './axios-client'
import type { ListQuarterlyLeaveUsageParams } from './adminQuarterlyLeaveUsage'
import type { QuarterlyLeaveUsageReport } from './types'

/** GET /team/reports/quarterly-leave-usage — VL days by month for the viewer's team. */
export async function getTeamQuarterlyLeaveUsage(
  params: ListQuarterlyLeaveUsageParams,
): Promise<QuarterlyLeaveUsageReport> {
  return apiGetData<QuarterlyLeaveUsageReport>(
    '/team/reports/quarterly-leave-usage',
    { params },
  )
}
