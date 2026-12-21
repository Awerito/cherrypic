import { useTranslation } from 'react-i18next'
import { sticker } from '@/components/AlbumCard'
import { coming } from '@/lib/coming'
import { formatDay } from '@/lib/format'
import type { Announcement } from '@/types/announcement'

/**
 * The announcement of an event whose photos are still to come: a band of
 * type alone, since there is no photo of it yet. What it says follows the
 * day of the event: how far it is, that it is today, or that the photos are
 * on the way.
 */
export function ComingEvent({ announcement }: { announcement: Announcement }) {
  const { t } = useTranslation()
  const { label, when, days } = coming(announcement.event_date, new Date())
  const details = [
    announcement.event_date && formatDay(announcement.event_date),
    announcement.place,
  ].filter(Boolean)
  return (
    // the yellow stays the same in the dark theme, so the text stays black
    <section className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-base border-2 border-border bg-chart-3 px-6 py-4 text-black shadow-shadow">
      <span className={sticker}>{t(`coming.label.${label}`)}</span>
      <h2 className="text-3xl leading-none">{announcement.name}</h2>
      {details.length > 0 && <span>{details.join(' · ')}</span>}
      {/* pushed to the far end of the band */}
      {when && (
        <span className="ml-auto text-3xl leading-none font-heading">
          {t(`coming.when.${when}`, { count: days })}
        </span>
      )}
    </section>
  )
}
