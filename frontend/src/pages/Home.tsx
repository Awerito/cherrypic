import { useEffect, useState } from 'react'
import { getStorefront } from '@/api/storefront'
import { AlbumCard, LatestEvent } from '@/components/AlbumCard'
import { ComingEvent } from '@/components/ComingEvent'
import type { Storefront } from '@/types/storefront'

/**
 * Public front page: the event that is coming, the latest one on top, and
 * the rest of the albums the admin put on show.
 */
export function Home() {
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
      <header className="border-b-2 border-border bg-secondary-background px-6 py-4">
        <h1 className="text-2xl">cherrypic</h1>
      </header>
      {/* three quarters of the window on a wide screen, all of it on a narrow one */}
      <main className="mx-auto flex flex-col gap-10 p-6 lg:w-3/4">
        {announcement && <ComingEvent announcement={announcement} />}
        {latest && <LatestEvent album={latest} />}
        {rest.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-2xl">{latest ? 'More albums' : 'Albums'}</h2>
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
