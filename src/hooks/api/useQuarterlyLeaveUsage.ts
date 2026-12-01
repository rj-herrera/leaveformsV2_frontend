import useSWR from 'swr'
import {
  getAdminQuarterlyLeaveUsage,
  type ListQuarterlyLeaveUsageParams,
} from '../../api/adminQuarterlyLeaveUsage'
import { getTeamQuarterlyLeaveUsage } from '../../api/teamQuarterlyLeaveUsage'
import { swrKeys } from './swrKeys'

/**
 * Page → hook → GET /admin/reports/quarterly-leave-usage.
 * Pass `null` to skip (team audience).
 */
export function useAdminQuarterlyLeaveUsage(
  params: ListQuarterlyLeaveUsageParams | null,
) {
  return useSWR(
    params == null ? null : swrKeys.adminQuarterlyLeaveUsage(params),
    params == null ? null : () => getAdminQuarterlyLeaveUsage(params),
  )
}

/**
 * Page → hook → GET /team/reports/quarterly-leave-usage.
 * Pass `null` to skip (admin audience).
 */
export function useTeamQuarterlyLeaveUsage(
  params: ListQuarterlyLeaveUsageParams | null,
) {
  return useSWR(
    params == null ? null : swrKeys.teamQuarterlyLeaveUsage(params),
    params == null ? null : () => getTeamQuarterlyLeaveUsage(params),
  )
}
