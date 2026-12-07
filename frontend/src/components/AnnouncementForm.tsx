import { useEffect, useState, type FormEvent } from 'react'
import {
  announce,
  getAnnouncement,
  removeAnnouncement,
} from '@/api/announcement'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Announcement } from '@/types/announcement'

/** what the fields hold: a day not chosen yet is an empty string */
interface Fields {
  name: string
  date: string
  place: string
}

const EMPTY: Fields = { name: '', date: '', place: '' }

const fieldsOf = (announcement: Announcement | null): Fields =>
  announcement
    ? {
        name: announcement.name,
        date: announcement.event_date ?? '',
        place: announcement.place,
      }
    : EMPTY

const field = 'flex w-56 flex-col gap-1 text-xs'
const optional = <span className="opacity-60">optional</span>

/**
 * The event the home page says photos are coming from: announce one, change
 * it or take it down. Only one event is announced at a time.
 */
export function AnnouncementForm() {
  // the announcement as the server has it, null when there is none
  const [announced, setAnnounced] = useState<Announcement | null>(null)
  const [fields, setFields] = useState<Fields>(EMPTY)

  useEffect(() => {
    getAnnouncement().then((announcement) => {
      setAnnounced(announcement)
      setFields(fieldsOf(announcement))
    })
  }, [])

  const set = (changed: Partial<Fields>) =>
    setFields((current) => ({ ...current, ...changed }))
  const changed = JSON.stringify(fields) !== JSON.stringify(fieldsOf(announced))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const saved = await announce({
      name: fields.name,
      event_date: fields.date || null,
      place: fields.place,
    })
    setAnnounced(saved)
    // as the server kept it: trimmed
    setFields(fieldsOf(saved))
  }

  async function handleRemove() {
    await removeAnnouncement()
    setAnnounced(null)
    setFields(EMPTY)
  }

  return (
    <section className="flex flex-col gap-2.5 rounded-base border-2 border-border bg-secondary-background p-3.5 shadow-shadow">
      <h2 className="text-xs font-heading tracking-wider uppercase">
        Coming event
      </h2>
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <label className={field}>
          Name
          <Input
            value={fields.name}
            maxLength={200}
            onChange={(event) => set({ name: event.target.value })}
          />
        </label>
        <label className={field}>
          <span>Date {optional}</span>
          <Input
            type="date"
            value={fields.date}
            onChange={(event) => set({ date: event.target.value })}
          />
        </label>
        <label className={field}>
          <span>Place {optional}</span>
          <Input
            value={fields.place}
            maxLength={200}
            onChange={(event) => set({ place: event.target.value })}
          />
        </label>
        {/* an event needs a name, and there is nothing to save until
            something changes */}
        <Button type="submit" disabled={!fields.name.trim() || !changed}>
          {announced ? 'Save' : 'Announce'}
        </Button>
        {announced && (
          <Button type="button" variant="neutral" onClick={handleRemove}>
            Remove
          </Button>
        )}
      </form>
      <p className="text-xs">
        {announced
          ? 'On top of the home page until you remove it, or publish a link as this event'
          : 'Tells the home page that the photos of an event are coming'}
      </p>
    </section>
  )
}
