import type { ShareBody } from '@/api/shares'
import type { Announcement } from '@/types/announcement'
import type { Share } from '@/types/share'

/**
 * A link as its page is setting it up. Nothing of it reaches the server
 * until the admin confirms it.
 */
export interface LinkDraft {
  photoIds: string[]
  /** the photos that stand for the link, among photoIds */
  coverIds: string[]
  title: string
  /** YYYY-MM-DD, or empty */
  eventDate: string
  place: string
  monetized: boolean
  onHome: boolean
  onTop: boolean
  /** true once the link took the name of the announced event */
  endsAnnouncement: boolean
  /**
   * How long the link lasts, counted from the moment it is confirmed:
   * milliseconds, null for ever, or 'keep' to leave its end where it is.
   */
  lifetime: number | null | 'keep'
}

/** The draft of a link that does not exist yet, showing the given photos. */
export const newDraft = (photoIds: string[]): LinkDraft => ({
  photoIds,
  coverIds: [],
  title: '',
  eventDate: '',
  place: '',
  monetized: false,
  onHome: false,
  onTop: false,
  endsAnnouncement: false,
  lifetime: null,
})

/** The draft of a link that exists, as it stands. */
export const draftOf = (share: Share): LinkDraft => ({
  photoIds: share.photo_ids,
  coverIds: share.cover_ids,
  title: share.title,
  eventDate: share.event_date ?? '',
  place: share.place,
  monetized: share.monetized,
  onHome: share.on_home,
  onTop: share.on_top,
  endsAnnouncement: false,
  lifetime: 'keep',
})

/**
 * What to send to create or change the link. keptExpiresAt is the end the
 * link has now, used when the draft keeps it. now is the current time in
 * milliseconds, from which a new lifetime is counted.
 */
export function toBody(
  draft: LinkDraft,
  keptExpiresAt: string | null,
  now: number,
): ShareBody {
  const { lifetime } = draft
  return {
    expires_at:
      lifetime === 'keep'
        ? keptExpiresAt
        : lifetime === null
          ? null
          : new Date(now + lifetime).toISOString(),
    photo_ids: draft.photoIds,
    cover_ids: draft.coverIds,
    monetized: draft.monetized,
    title: draft.title,
    event_date: draft.eventDate || null,
    place: draft.place,
    on_home: draft.onHome,
    on_top: draft.onTop,
    // a link that left the home page again is not the album of the event
    ends_announcement: draft.endsAnnouncement && draft.onHome,
  }
}

/** Puts an id in a list or takes it out, keeping the given order. */
function toggled(ids: string[], id: string, order: string[]): string[] {
  const next = ids.includes(id)
    ? ids.filter((other) => other !== id)
    : [...ids, id]
  return order.filter((other) => next.includes(other))
}

/**
 * Puts a photo in the link or takes it out. order is every photo of the
 * folder, as the folder lists them.
 */
export function withPhotoToggled(
  draft: LinkDraft,
  photoId: string,
  order: string[],
): LinkDraft {
  const photoIds = toggled(draft.photoIds, photoId, order)
  return {
    ...draft,
    photoIds,
    // a photo that left the link cannot be on its cover
    coverIds: draft.coverIds.filter((id) => photoIds.includes(id)),
  }
}

/** Puts a photo of the link on its cover, or takes it off. */
export const withCoverToggled = (
  draft: LinkDraft,
  photoId: string,
  order: string[],
): LinkDraft => ({
  ...draft,
  coverIds: toggled(draft.coverIds, photoId, order),
})

/** Shows the link on the home page or not. Off it, it cannot be on top. */
export const withOnHome = (draft: LinkDraft, onHome: boolean): LinkDraft => ({
  ...draft,
  onHome,
  onTop: onHome && draft.onTop,
})

/** Puts the link on top of the home page or not. On top, it is on it. */
export const withOnTop = (draft: LinkDraft, onTop: boolean): LinkDraft => ({
  ...draft,
  onTop,
  onHome: onTop || draft.onHome,
})

/**
 * Makes the link the album of the announced event: it takes its name, day
 * and place, and goes on top of the home page.
 */
export const publishedAs = (
  draft: LinkDraft,
  announcement: Announcement,
): LinkDraft => ({
  ...draft,
  title: announcement.name,
  eventDate: announcement.event_date ?? '',
  place: announcement.place,
  onHome: true,
  onTop: true,
  endsAnnouncement: true,
})
