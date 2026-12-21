import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  announce,
  getAnnouncement,
  removeAnnouncement,
} from '@/api/announcement'
import { chip } from '@/components/AlbumCard'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDay } from '@/lib/format'
import { cn } from '@/lib/utils'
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

/**
 * The event the home page says photos are coming from, told in one line:
 * announce one, change it or take it down, in a form over the page. Only one
 * event is announced at a time.
 */
export function AnnouncementForm() {
  const { t } = useTranslation()
  const optional = (
    <span className="opacity-60">{t('admin.link.optional')}</span>
  )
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
      <h2 className={cn(chip, 'bg-chart-3')}>{t('admin.announce.title')}</h2>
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
          <span className="opacity-60">{t('admin.announce.none')}</span>
        )}
      </p>
      <Button variant="neutral" size="sm" onClick={() => setEditing(true)}>
        {announced ? t('admin.announce.edit') : t('admin.announce.announce')}
      </Button>
      {editing && (
        <Modal title={t('admin.announce.title')} onClose={close} dismissible>
          <p className="text-sm">
            {announced
              ? t('admin.announce.on_top_note')
              : t('admin.announce.note')}
          </p>
          <form
            onSubmit={handleSubmit}
            className="flex flex-wrap items-end gap-3"
          >
            <label className={field}>
              {t('admin.announce.name')}
              <Input
                value={fields.name}
                maxLength={200}
                onChange={(event) => set({ name: event.target.value })}
              />
            </label>
            <label className={field}>
              <span>
                {t('admin.announce.date')} {optional}
              </span>
              <Input
                type="date"
                value={fields.date}
                onChange={(event) => set({ date: event.target.value })}
              />
            </label>
            <label className={field}>
              <span>
                {t('admin.place')} {optional}
              </span>
              <Input
                value={fields.place}
                maxLength={200}
                onChange={(event) => set({ place: event.target.value })}
              />
            </label>
            {/* an event needs a name, and there is nothing to save until
            something changes */}
            <Button type="submit" disabled={!fields.name.trim() || !changed}>
              {announced ? t('common.save') : t('admin.announce.announce')}
            </Button>
            {announced && (
              <Button type="button" variant="neutral" onClick={handleRemove}>
                {t('admin.announce.remove')}
              </Button>
            )}
          </form>
        </Modal>
      )}
    </section>
  )
}
