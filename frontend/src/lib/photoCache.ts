// photos kept on disk are dropped when the site went unused for this long
const IDLE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000
// localStorage entry with the time the site was last opened, in ms
const LAST_USE = 'photoCacheLastUse'

/** Deletes every photo kept on disk by the service worker (public/sw.js). */
export const clearPhotoCache = () => caches.delete('photos')

/**
 * Starts the service worker that keeps thumbnails and previews on disk,
 * after dropping what it kept if this browser has not opened the site for
 * IDLE_LIMIT_MS.
 */
export async function startPhotoCache() {
  // absent outside HTTPS and localhost
  if (!('serviceWorker' in navigator)) return

  const lastUse = Number(localStorage.getItem(LAST_USE))
  if (lastUse && Date.now() - lastUse > IDLE_LIMIT_MS) await clearPhotoCache()
  localStorage.setItem(LAST_USE, String(Date.now()))

  navigator.serviceWorker.register('/sw.js')
}
