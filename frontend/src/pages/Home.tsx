import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getStorefront } from '@/api/storefront'
import { AlbumCard, LatestEvent } from '@/components/AlbumCard'
import { ComingEvent } from '@/components/ComingEvent'
import { TopBar } from '@/components/TopBar'
import type { Storefront } from '@/types/storefront'

/**
 * Public front page: the event that is coming, the latest one on top, and
 * the rest of the albums the admin put on show.
 */
export function Home() {
  const { t } = useTranslation()
  const [storefront, setStorefront] = useState<Storefront | null>(null)

  useEffect(() => {
    getStorefront().then(setStorefront)
  }, [])

  if (!storefront) return null
  const { announcement, albums } = storefront
  const latest = albums.find((album) => album.on_top)
  const rest = albums.filter((album) => album !== latest)

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      {/* three quarters of the window on a wide screen, all of it on a narrow one */}
      <main className="mx-auto flex flex-col gap-10 p-6 lg:w-3/4">
        {announcement && <ComingEvent announcement={announcement} />}
        {latest && <LatestEvent album={latest} />}
        {rest.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-2xl">
              {latest ? t('home.more_albums') : t('home.albums')}
            </h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(19rem,1fr))] gap-x-6 gap-y-8">
              {rest.map((album) => (
                <li key={album.token}>
                  <AlbumCard album={album} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
