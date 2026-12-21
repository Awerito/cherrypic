import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CoverMosaic } from '@/components/CoverMosaic'
import { EventHead } from '@/components/EventCard'
import { buttonVariants } from '@/components/ui/button'
import { formatDay, plural } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Album } from '@/types/storefront'

export const chip =
  'rounded-base border-2 border-border px-2 text-xs font-heading tracking-wider text-black uppercase'

/** the red tilted label on top of the home page: "Latest event", "In 4 days" */
export const sticker =
  '-rotate-3 border-2 border-border bg-chart-2 px-3 py-0.5 text-sm font-heading tracking-wider text-black uppercase'

/** Says whether the photos of an album are free or monetized. */
export function Kind({
  album,
  className,
}: {
  album: Pick<Album, 'monetized'>
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        chip,
        album.monetized ? 'bg-chart-3' : 'bg-chart-4',
        className,
      )}
    >
      {album.monetized ? t('kind.monetized') : t('kind.free')}
    </span>
  )
}

/** How many photos an album holds, and how many of them a monetized one gives away. */
const counts = (album: Album) =>
  plural(album.photo_count, 'photo') +
  (album.monetized && album.free_count > 0
    ? ` · ${plural(album.free_count, 'free sample')}`
    : '')

/** One of the albums of the home page: its cover, and its basics under it. */
export function AlbumCard({ album }: { album: Album }) {
  return (
    <Link to={`/s/${album.token}`} title={album.title} className="block">
      <div className="relative overflow-hidden rounded-base border-2 border-border shadow-shadow">
        <CoverMosaic photos={album.cover} />
        <Kind album={album} className="absolute bottom-2 left-2" />
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="truncate text-lg font-heading">{album.title}</span>
        <span className="text-xs whitespace-nowrap">{counts(album)}</span>
      </div>
    </Link>
  )
}

/**
 * The album on top of the home page: the latest event, with its cover shown
 * large beside its name.
 */
export function LatestEvent({ album }: { album: Album }) {
  const details = [
    album.event_date && formatDay(album.event_date),
    album.place,
  ].filter(Boolean)
  return (
    <EventHead
      card={
        <>
          <span className={cn(sticker, 'self-start')}>Latest event</span>
          <h2 className="text-4xl leading-none break-words sm:text-5xl">
            {album.title}
          </h2>
          {details.length > 0 && <p>{details.join(' · ')}</p>}
          <p className="flex items-center gap-2.5">
            {plural(album.photo_count, 'photo')}
            <Kind album={album} />
          </p>
          <Link
            to={`/s/${album.token}`}
            className={cn(buttonVariants(), 'self-start')}
          >
            See the album
          </Link>
        </>
      }
      cover={
        <Link
          to={`/s/${album.token}`}
          aria-label={`See ${album.title}`}
          className="relative block overflow-hidden rounded-base border-2 border-border shadow-shadow"
        >
          <CoverMosaic photos={album.cover} large />
          {album.monetized && album.free_count > 0 && (
            <span className={cn(chip, 'absolute top-2 right-2 bg-chart-4')}>
              {plural(album.free_count, 'free sample')}
            </span>
          )}
        </Link>
      }
    />
  )
}
