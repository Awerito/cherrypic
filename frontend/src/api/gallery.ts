import type { Gallery } from '@/types/gallery'
import { get } from './client'

/** Loads the folder behind a share link. Rejects with 404 once the link is gone. */
export const getGallery = (token: string) => get<Gallery>(`/s/${token}`)

/** URL that makes the browser download the original of one photo. */
export const photoDownloadUrl = (token: string, photoId: string) =>
  `/api/s/${token}/photos/${photoId}/download`

/** URL a form posts the chosen photo ids to, to download them as one ZIP. */
export const zipUrl = (token: string) => `/api/s/${token}/zip`
