import type { Gallery } from '@/types/gallery'
import { get } from './client'

/**
 * A gallery is reached through a source path under /api:
 * "/home" for the public home page, "/s/<token>" for a share link.
 */

/** Loads the gallery. Rejects with 404 when the source has nothing to show. */
export const getGallery = (source: string) => get<Gallery>(source)

/** URL that makes the browser download the original of one photo. */
export const photoDownloadUrl = (source: string, photoId: string) =>
  `/api${source}/photos/${photoId}/download`

/** URL a form posts the chosen photo ids to, to download them as one ZIP. */
export const zipUrl = (source: string) => `/api${source}/zip`
