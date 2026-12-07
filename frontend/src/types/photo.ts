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

/** A photo registered in the backend whose file is still to be uploaded. */
export interface PhotoUpload {
  id: string
  /** presigned URL that accepts the file with a PUT */
  upload_url: string
}
