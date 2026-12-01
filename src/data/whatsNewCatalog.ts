/**
 * Preview catalog for the What's New modal.
 * Kept out of the presentation components. This file is the stand-in until
 * the API catalog is connected. Notes match the requested sample layout and
 * are not a confirmed production changelog.
 */

export type WhatsNewCategoryId = 'new' | 'updated' | 'fixed' | 'removed'

export type WhatsNewAudience = 'approver' | 'admin'

export type WhatsNewCatalogNote = {
  id: string
  category: WhatsNewCategoryId
  module: string
  title: string
  description: string
  sort: number
  /** Empty or omitted: every signed-in user. */
  audience?: WhatsNewAudience[]
}

export type WhatsNewCatalogRelease = {
  id: string
  version: string
  title: string
  /** ISO date, YYYY-MM-DD. */
  releasedOn: string
  summary?: string
  published: boolean
  notes: WhatsNewCatalogNote[]
}

export const WHATS_NEW_CATALOG: WhatsNewCatalogRelease[] = [
  {
    id: '2026.12.1',
    version: '1.0.0',
    title: 'Leave Forms Revamp',
    releasedOn: '2026-12-01',
    summary: 'A clearer view of leave requests, approvals, and administrative reports.',
    published: true,
    notes: [
      {
        id: 'leave-monetization-candidates',
        category: 'new',
        module: 'Leave Reports',
        title: 'Leave Monetization Candidates',
        description:
          'Identify employees who may qualify for vacation leave monetization.',
        sort: 1,
        audience: ['admin'],
      },
      {
        id: 'employees-with-lwop',
        category: 'new',
        module: 'Leave Reports',
        title: 'Employees with LWOP',
        description: 'Monitor employees with Leave Without Pay records.',
        sort: 2,
        audience: ['admin'],
      },
      {
        id: 'leave-approval-status',
        category: 'updated',
        module: 'My Leave',
        title: 'Leave Approval Status',
        description:
          'Provides clearer visibility of leave requests awaiting approval, pending Admin confirmation, and fully approved requests.',
        sort: 1,
      },
      {
        id: 'pending-leave-requests',
        category: 'updated',
        module: 'Leave Administration',
        title: 'Pending Leave Requests',
        description:
          'Allows approvers to monitor pending leave requests regardless of the selected month.',
        sort: 2,
        audience: ['approver', 'admin'],
      },
      {
        id: 'leave-cancellation-process',
        category: 'updated',
        module: 'Leave Administration',
        title: 'Leave Cancellation Process',
        description:
          'Simplifies the cancellation workflow by eliminating unnecessary approval steps.',
        sort: 3,
        audience: ['approver', 'admin'],
      },
    ],
  },
]
