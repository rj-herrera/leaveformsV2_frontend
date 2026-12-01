import {
  WHATS_NEW_CATALOG,
  type WhatsNewAudience,
  type WhatsNewCatalogRelease,
  type WhatsNewCategoryId,
} from '../data/whatsNewCatalog'

export const WHATS_NEW_CATEGORY_ORDER: WhatsNewCategoryId[] = [
  'new',
  'updated',
  'fixed',
  'removed',
]

export type WhatsNewViewer = {
  approver: boolean
  admin: boolean
}

export type WhatsNewNoteView = {
  id: string
  module: string
  title: string
  description: string
}

export type WhatsNewCategoryView = {
  id: WhatsNewCategoryId
  notes: WhatsNewNoteView[]
}

export type WhatsNewReleaseView = {
  id: string
  version: string
  title: string
  releasedOn: string
  releasedOnLabel: string
  summary: string | null
  isLatest: boolean
  categories: WhatsNewCategoryView[]
}

export type WhatsNewCatalogView = {
  releases: WhatsNewReleaseView[]
  latestReleaseId: string | null
  unread: boolean
}

function formatReleasedOn(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  )
  if (Number.isNaN(date.getTime())) return isoDate

  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function noteVisible(
  audience: WhatsNewAudience[] | undefined,
  viewer: WhatsNewViewer,
): boolean {
  if (!audience || audience.length === 0) return true

  return audience.some((role) => {
    if (role === 'admin') return viewer.admin
    return viewer.approver
  })
}

function categoriesFor(
  release: WhatsNewCatalogRelease,
  viewer: WhatsNewViewer,
): WhatsNewCategoryView[] {
  return WHATS_NEW_CATEGORY_ORDER.flatMap((categoryId) => {
    const notes = release.notes
      .filter(
        (note) =>
          note.category === categoryId && noteVisible(note.audience, viewer),
      )
      .slice()
      .sort((left, right) => left.sort - right.sort)
      .map((note) => ({
        id: note.id,
        module: note.module,
        title: note.title,
        description: note.description,
      }))

    if (notes.length === 0) return []

    return [{ id: categoryId, notes }]
  })
}

/**
 * Published releases visible to this viewer, newest first.
 * A shared release date uses the later catalog entry as the newer one.
 */
export function presentWhatsNew(
  viewer: WhatsNewViewer,
  acknowledgedReleaseId: string | null,
  catalog: WhatsNewCatalogRelease[] = WHATS_NEW_CATALOG,
): WhatsNewCatalogView {
  const releases = catalog
    .map((release, index) => ({ release, index }))
    .filter(({ release }) => release.published)
    .map(({ release, index }) => ({
      index,
      releasedOn: release.releasedOn,
      view: {
        id: release.id,
        version: release.version,
        title: release.title,
        releasedOn: release.releasedOn,
        releasedOnLabel: formatReleasedOn(release.releasedOn),
        summary: release.summary?.trim() ? release.summary.trim() : null,
        isLatest: false,
        categories: categoriesFor(release, viewer),
      } satisfies WhatsNewReleaseView,
    }))
    .filter((entry) => entry.view.categories.length > 0)
    .sort((left, right) => {
      const byDate = right.releasedOn.localeCompare(left.releasedOn)
      if (byDate !== 0) return byDate
      return right.index - left.index
    })
    .map((entry, position) => ({
      ...entry.view,
      isLatest: position === 0,
    }))

  const latestReleaseId = releases[0]?.id ?? null

  return {
    releases,
    latestReleaseId,
    unread:
      latestReleaseId != null && acknowledgedReleaseId !== latestReleaseId,
  }
}
