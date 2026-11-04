import { Navigate, Outlet } from 'react-router-dom'
import { homePath } from '../utils/homePath'
import { useAuth, type UserRole } from './AuthContext'

/** Blocks authenticated users who lack the required role (e.g. team/admin deep links). */
export function RequireCapability({
  capability,
  redirectTo,
}: {
  capability: UserRole
  redirectTo?: string
}) {
  const { user } = useAuth()
  const fallback = redirectTo ?? homePath(user.isPresident)

  if (!user.roles[capability]) {
    return <Navigate to={fallback} replace />
  }

  return <Outlet />
}

/** Team monthly report: approvers, or anyone granted all-employee access. */
export function RequireMonthlyAttendanceAccess() {
  const { user } = useAuth()

  if (user.roles.approver || user.canViewAllMonthlyAttendance) {
    return <Outlet />
  }

  return <Navigate to={homePath(user.isPresident)} replace />
}
