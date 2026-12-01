/**
 * Sample quarterly leave usage for the Leave Summary Report prototype.
 * Not loaded from the API and not written into application stores.
 */

export const QUARTERLY_LEAVE_SUMMARY_GROUPS = [
  'IT',
  'HR',
  'Finance',
  'Administration',
] as const

export type QuarterlyLeaveSummaryGroup =
  (typeof QUARTERLY_LEAVE_SUMMARY_GROUPS)[number]

export type QuarterlyLeaveMonth =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12

export type QuarterlyLeaveSummaryMock = {
  employeeId: string
  employeeNumber: string
  employeeName: string
  group: QuarterlyLeaveSummaryGroup
  year: number
  /** Leave days for calendar months 1–12. */
  monthlyLeaveUsage: Record<QuarterlyLeaveMonth, number>
  /**
   * Included in the approver demonstration subset.
   * This flag is not an authorization check.
   */
  teamVisible: boolean
}

const MONTHS: readonly QuarterlyLeaveMonth[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
]

function months(
  days: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ],
): Record<QuarterlyLeaveMonth, number> {
  return Object.fromEntries(
    MONTHS.map((month, index) => [month, days[index]]),
  ) as Record<QuarterlyLeaveMonth, number>
}

export const QUARTERLY_LEAVE_SUMMARY_MOCK: readonly QuarterlyLeaveSummaryMock[] =
  [
    {
      employeeId: 'MOCK-001',
      employeeNumber: '10218',
      employeeName: 'Mara Santos',
      group: 'IT',
      year: 2026,
      teamVisible: true,
      monthlyLeaveUsage: months([4, 3, 4, 2, 1, 1, 0, 2, 1, 1, 0, 2]),
    },
    {
      employeeId: 'MOCK-002',
      employeeNumber: '10345',
      employeeName: 'Leon Rivera',
      group: 'HR',
      year: 2026,
      teamVisible: true,
      monthlyLeaveUsage: months([3, 3.5, 3, 1, 1, 0, 2, 2, 2, 0, 1, 1]),
    },
    {
      employeeId: 'MOCK-003',
      employeeNumber: '10402',
      employeeName: 'Pia Navarro',
      group: 'IT',
      year: 2026,
      teamVisible: true,
      monthlyLeaveUsage: months([3, 3, 3, 4, 2.5, 2, 1, 1, 1, 0, 0, 1]),
    },
    {
      employeeId: 'MOCK-004',
      employeeNumber: '10567',
      employeeName: 'Carlo Mendoza',
      group: 'Finance',
      year: 2026,
      teamVisible: true,
      monthlyLeaveUsage: months([4, 3, 3, 2, 2, 2, 5, 4, 3, 1, 1, 0]),
    },
    {
      employeeId: 'MOCK-005',
      employeeNumber: '10611',
      employeeName: 'Elena Cruz',
      group: 'HR',
      year: 2026,
      teamVisible: true,
      monthlyLeaveUsage: months([1, 2, 3, 0, 1, 0, 3, 3, 3, 4, 3.5, 2]),
    },
    {
      employeeId: 'MOCK-006',
      employeeNumber: '10784',
      employeeName: 'Benito Flores',
      group: 'Finance',
      year: 2026,
      teamVisible: true,
      monthlyLeaveUsage: months([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    },
    {
      employeeId: 'MOCK-007',
      employeeNumber: '10823',
      employeeName: 'Sofia Ramos',
      group: 'Administration',
      year: 2026,
      teamVisible: false,
      monthlyLeaveUsage: months([2, 2, 2, 0, 0, 0, 4, 4, 3, 3, 3, 3]),
    },
    {
      employeeId: 'MOCK-008',
      employeeNumber: '10956',
      employeeName: 'Diego Alvarez',
      group: 'Administration',
      year: 2026,
      teamVisible: false,
      monthlyLeaveUsage: months([5, 3, 2.5, 3, 3, 2.5, 1, 0, 1, 4, 4, 2]),
    },
    {
      employeeId: 'MOCK-001',
      employeeNumber: '10218',
      employeeName: 'Mara Santos',
      group: 'IT',
      year: 2025,
      teamVisible: true,
      monthlyLeaveUsage: months([2, 2, 1, 3, 3, 4, 0, 1, 0, 2, 2, 1]),
    },
    {
      employeeId: 'MOCK-002',
      employeeNumber: '10345',
      employeeName: 'Leon Rivera',
      group: 'HR',
      year: 2025,
      teamVisible: true,
      monthlyLeaveUsage: months([1, 1, 0.5, 2, 2, 2, 4, 3, 3, 0, 0, 0]),
    },
    {
      employeeId: 'MOCK-003',
      employeeNumber: '10402',
      employeeName: 'Pia Navarro',
      group: 'IT',
      year: 2025,
      teamVisible: true,
      monthlyLeaveUsage: months([3, 3, 2.5, 1, 1, 1, 0, 0, 0, 4, 3, 3]),
    },
    {
      employeeId: 'MOCK-004',
      employeeNumber: '10567',
      employeeName: 'Carlo Mendoza',
      group: 'Finance',
      year: 2025,
      teamVisible: true,
      monthlyLeaveUsage: months([0, 0, 0, 5, 4, 2, 2, 2, 2, 3, 3.5, 3]),
    },
    {
      employeeId: 'MOCK-005',
      employeeNumber: '10611',
      employeeName: 'Elena Cruz',
      group: 'HR',
      year: 2025,
      teamVisible: true,
      monthlyLeaveUsage: months([4, 3, 2, 3, 3, 3, 1, 1, 1, 2.5, 3, 3]),
    },
    {
      employeeId: 'MOCK-006',
      employeeNumber: '10784',
      employeeName: 'Benito Flores',
      group: 'Finance',
      year: 2025,
      teamVisible: true,
      monthlyLeaveUsage: months([1, 0, 1, 0, 0, 0, 2, 2, 1, 0, 1, 0]),
    },
    {
      employeeId: 'MOCK-007',
      employeeNumber: '10823',
      employeeName: 'Sofia Ramos',
      group: 'Administration',
      year: 2025,
      teamVisible: false,
      monthlyLeaveUsage: months([3, 3, 4, 1, 1, 1, 4, 3, 3, 2.5, 3, 3]),
    },
    {
      employeeId: 'MOCK-008',
      employeeNumber: '10956',
      employeeName: 'Diego Alvarez',
      group: 'Administration',
      year: 2025,
      teamVisible: false,
      monthlyLeaveUsage: months([0, 0, 0, 0, 0, 0, 6, 4, 2, 1, 1, 1]),
    },
    {
      employeeId: 'MOCK-001',
      employeeNumber: '10218',
      employeeName: 'Mara Santos',
      group: 'IT',
      year: 2024,
      teamVisible: true,
      monthlyLeaveUsage: months([1, 1, 1, 2, 2, 2, 4, 3, 4, 0, 0, 0]),
    },
    {
      employeeId: 'MOCK-002',
      employeeNumber: '10345',
      employeeName: 'Leon Rivera',
      group: 'HR',
      year: 2024,
      teamVisible: true,
      monthlyLeaveUsage: months([4, 3, 3, 3, 3.5, 3, 1, 1, 1, 2, 2, 2]),
    },
    {
      employeeId: 'MOCK-003',
      employeeNumber: '10402',
      employeeName: 'Pia Navarro',
      group: 'IT',
      year: 2024,
      teamVisible: true,
      monthlyLeaveUsage: months([2.5, 3, 3, 0, 0, 0, 3, 3, 3, 4, 4, 4]),
    },
    {
      employeeId: 'MOCK-004',
      employeeNumber: '10567',
      employeeName: 'Carlo Mendoza',
      group: 'Finance',
      year: 2024,
      teamVisible: true,
      monthlyLeaveUsage: months([2, 2, 2, 4, 4, 3, 0, 1, 0, 3, 3, 3]),
    },
    {
      employeeId: 'MOCK-005',
      employeeNumber: '10611',
      employeeName: 'Elena Cruz',
      group: 'HR',
      year: 2024,
      teamVisible: true,
      monthlyLeaveUsage: months([0, 0, 0, 1, 2, 3, 5, 3, 2, 3, 3, 3.5]),
    },
    {
      employeeId: 'MOCK-006',
      employeeNumber: '10784',
      employeeName: 'Benito Flores',
      group: 'Finance',
      year: 2024,
      teamVisible: true,
      monthlyLeaveUsage: months([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    },
    {
      employeeId: 'MOCK-007',
      employeeNumber: '10823',
      employeeName: 'Sofia Ramos',
      group: 'Administration',
      year: 2024,
      teamVisible: false,
      monthlyLeaveUsage: months([4, 4, 2, 1, 0, 1, 2, 2, 2, 3, 3, 4]),
    },
    {
      employeeId: 'MOCK-008',
      employeeNumber: '10956',
      employeeName: 'Diego Alvarez',
      group: 'Administration',
      year: 2024,
      teamVisible: false,
      monthlyLeaveUsage: months([1, 1, 1, 2.5, 3, 3, 4, 3, 3, 0, 0, 1]),
    },
  ]
