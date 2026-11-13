import type { AuthUser } from '../auth/AuthContext'

/** Highest signed-in capability: Admin, then Approver, else Employee. */
export function userRoleLabel(roles: AuthUser['roles']): string {
  if (roles.admin) return 'Admin'
  if (roles.approver) return 'Approver'
  return 'Employee'
}
