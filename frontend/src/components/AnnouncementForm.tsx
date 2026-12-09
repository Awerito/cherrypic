import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import {
  announce,
  getAnnouncement,
  removeAnnouncement,
} from '@/api/announcement'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDay } from '@/lib/format'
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
 * The event the home page says photos are coming from, told in one line:
 * announce one, change it or take it down, in a form over the page. Only one
 * event is announced at a time.
 */
export function AnnouncementForm() {
  // the announcement as the server has it, null when there is none
  const [announced, setAnnounced] = useState<Announcement | null>(null)
  const [fields, setFields] = useState<Fields>(EMPTY)
  // the form is open over the folders
  const [editing, setEditing] = useState(false)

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
    setEditing(false)
  }

  async function handleRemove() {
    await removeAnnouncement()
    setAnnounced(null)
    setFields(EMPTY)
    setEditing(false)
  }

  // closing without saving drops what was typed
  function close() {
    setFields(fieldsOf(announced))
    setEditing(false)
  }

  return (
    <section className="flex min-h-14 items-center gap-3 rounded-base border-2 border-border bg-secondary-background px-3.5 py-2.5 text-sm shadow-shadow">
      <h2 className="rounded-base border-2 border-border bg-chart-3 px-1.5 text-xs font-heading tracking-wider uppercase">
        Coming event
      </h2>
      <p className="min-w-0 grow truncate">
        {announced ? (
          <b>
            {[
              announced.name,
              announced.event_date && formatDay(announced.event_date),
              announced.place,
            ]
              .filter(Boolean)
              .join(' · ')}
          </b>
        ) : (
          <span className="opacity-60">Nothing announced</span>
        )}
      </p>
      <Button variant="neutral" size="sm" onClick={() => setEditing(true)}>
        {announced ? 'Edit' : 'Announce'}
      </Button>
      {editing && (
        <dialog
          // a native modal dialog brings the backdrop, focus trap and Esc to close
          ref={(dialog) => {
            if (dialog && !dialog.open) dialog.showModal()
          }}
          onClose={close}
          className="m-auto w-full max-w-3xl rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow backdrop:bg-overlay"
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl">Coming event</h2>
              <p className="text-sm">
                {announced
                  ? 'On top of the home page until you remove it, or publish a link as this event'
                  : 'Tells the home page that the photos of an event are coming'}
              </p>
            </div>
            <Button
              variant="neutral"
              size="icon-xs"
              aria-label="Close"
              onClick={close}
            >
              <X />
            </Button>
          </div>
          <form
            onSubmit={handleSubmit}
            className="flex flex-wrap items-end gap-3"
          >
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
        </dialog>
      )}
    </section>
  )
}
