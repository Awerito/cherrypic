import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CoverMosaic } from '@/components/CoverMosaic'
import { EventHead } from '@/components/EventCard'
import { buttonVariants } from '@/components/ui/button'
import { formatDay } from '@/lib/format'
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

/** One of the albums of the home page: its cover, and its basics under it. */
export function AlbumCard({ album }: { album: Album }) {
  const { t } = useTranslation()
  // how many photos it holds, and how many of them a monetized one gives away
  const counts =
    t('count.photos', { count: album.photo_count }) +
    (album.monetized && album.free_count > 0
      ? ` · ${t('count.free_samples', { count: album.free_count })}`
      : '')
  return (
    <Link to={`/s/${album.token}`} title={album.title} className="block">
      <div className="relative overflow-hidden rounded-base border-2 border-border shadow-shadow">
        <CoverMosaic photos={album.cover} />
        <Kind album={album} className="absolute bottom-2 left-2" />
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="truncate text-lg font-heading">{album.title}</span>
        <span className="text-xs whitespace-nowrap">{counts}</span>
      </div>
    </Link>
  )
}

/**
 * The album on top of the home page: the latest event, with its cover shown
 * large beside its name.
 */
export function LatestEvent({ album }: { album: Album }) {
  const { t } = useTranslation()
  const details = [
    album.event_date && formatDay(album.event_date),
    album.place,
  ].filter(Boolean)
  return (
    <EventHead
      card={
        <>
          <span className={cn(sticker, 'self-start')}>
            {t('home.latest_event')}
          </span>
          <h2 className="text-4xl leading-none break-words sm:text-5xl">
            {album.title}
          </h2>
          {details.length > 0 && <p>{details.join(' · ')}</p>}
          <p className="flex items-center gap-2.5">
            {t('count.photos', { count: album.photo_count })}
            <Kind album={album} />
          </p>
          <Link
            to={`/s/${album.token}`}
            className={cn(buttonVariants(), 'self-start')}
          >
            {t('home.see_album')}
          </Link>
        </>
      }
      cover={
        <Link
          to={`/s/${album.token}`}
          aria-label={t('home.see', { title: album.title })}
          className="relative block overflow-hidden rounded-base border-2 border-border shadow-shadow"
        >
          <CoverMosaic photos={album.cover} large />
          {album.monetized && album.free_count > 0 && (
            <span className={cn(chip, 'absolute top-2 right-2 bg-chart-4')}>
              {t('count.free_samples', { count: album.free_count })}
            </span>
          )}
        </Link>
      }
    />
  )
}
