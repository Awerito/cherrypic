export interface Photo {
  id: string
  filename: string
  /** size of the original, in pixels */
  width: number
  height: number
  /** short-lived URLs served by the storage server */
  thumb_url: string
  preview_url: string
}

/** The colours of a photo, apart from the photo: a few cells of tint. */
export interface Tint {
  /** how many cells across and down */
  width: number
  height: number
  /** three bytes per cell, red green and blue, row by row, in base64 */
  data: string
}

/** A photo as a visitor gets it. */
export interface GalleryPhoto extends Photo {
  /**
   * True when the two URLs lead to the photo as it is, and it can be
   * downloaded. False only on a monetized link, for photos not on its cover.
   */
  free: boolean
  /**
   * When not free, the two URLs lead to black and white, watermarked
   * versions, and this carries the colours. Null for a free photo.
   */
  tint: Tint | null
}

/** A photo registered in the backend whose file is still to be uploaded. */
export interface PhotoUpload {
  id: string
  /** presigned URL that accepts the file with a PUT */
  upload_url: string
}
