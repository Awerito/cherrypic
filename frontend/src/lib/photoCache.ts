/** Starts the service worker that keeps thumbnails and previews on disk. */
export function startPhotoCache() {
  // absent outside HTTPS and localhost
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
}

/** Deletes every photo kept on disk by the service worker (public/sw.js). */
export const clearPhotoCache = () => caches.delete('photos')
