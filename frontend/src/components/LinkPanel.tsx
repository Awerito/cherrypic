import { useState, type ReactNode } from 'react'
import { shareUrl } from '@/api/shares'
import { LifetimeSelect } from '@/components/LifetimeSelect'
import { Panel, PanelSection } from '@/components/Panel'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { formatDate, formatDay } from '@/lib/format'
import {
  publishedAs,
  withOnHome,
  withOnTop,
  type LinkDraft,
} from '@/lib/linkDraft'
import type { Announcement } from '@/types/announcement'
import type { Share } from '@/types/share'

interface LinkPanelProps {
  /** shown where the link has no title of its own, and on the way back */
  folderName: string
  /** the link as it stands, null for one that does not exist yet */
  link: Share | null
  draft: LinkDraft
  /** the event announced on the home page, if any */
  announcement: Announcement | null
  /** true when the draft holds something the link does not have yet */
  unsaved: boolean
  onChange: (draft: LinkDraft) => void
  /** asks to create the link, or to save the changes to it */
  onKeep: () => void
  /** asks to go back to the folder */
  onLeave: () => void
  onRevoke: () => void
}

const tick = 'flex cursor-pointer items-center gap-2 text-xs'

/** A field of the panel under its label. Every one of them may stay empty. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span>
        {label} <span className="opacity-60">optional</span>
      </span>
      {children}
    </label>
  )
}

/**
 * Everything the admin sets on a link, in one column beside its photos.
 * Nothing changes on the server until "Create link" or "Save changes".
 */
export function LinkPanel({
  folderName,
  link,
  draft,
  announcement,
  unsaved,
  onChange,
  onKeep,
  onLeave,
  onRevoke,
}: LinkPanelProps) {
  const [copied, setCopied] = useState(false)
  const set = (fields: Partial<LinkDraft>) => onChange({ ...draft, ...fields })

  async function handleCopy() {
    await navigator.clipboard.writeText(shareUrl(link!))
    setCopied(true)
  }

  return (
    <Panel>
      <PanelSection title={link ? 'Link' : 'New link'}>
        {/* a link has an address to copy only once it exists */}
        {link && (
          <>
            <button
              type="button"
              title="Copy the full link"
              onClick={handleCopy}
              className="cursor-copy truncate text-left text-xs font-heading underline"
            >
              /s/{link.token}
            </button>
            <Button variant="neutral" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            {/* the page a visitor gets, in a tab of its own */}
            <a
              href={shareUrl(link)}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: 'neutral' })}
            >
              Open link
            </a>
          </>
        )}
        <Field label="Title">
          <Input
            value={draft.title}
            // what the link goes by while it has no title
            placeholder={folderName}
            maxLength={200}
            onChange={(event) => set({ title: event.target.value })}
          />
        </Field>
        <LifetimeSelect
          value={draft.lifetime}
          onChange={(lifetime) => set({ lifetime })}
          keep={
            link
              ? link.expires_at
                ? `Unchanged: expires ${formatDate(link.expires_at)}`
                : 'Unchanged: never expires'
              : undefined
          }
        />
        <label className={tick}>
          <Checkbox
            checked={draft.monetized}
            onCheckedChange={(checked) => set({ monetized: checked === true })}
            className="size-5 bg-secondary-background"
          />
          Monetized: watermarked, no free downloads
        </label>
      </PanelSection>

      <PanelSection title="Home page">
        {/* offered until this link takes it */}
        {announcement && !draft.endsAnnouncement && (
          <div className="flex flex-col items-start gap-1.5 rounded-base border-2 border-border bg-chart-3 p-2 text-black">
            <span className="text-xs">
              You announced <b>{announcement.name}</b>
              {announcement.event_date &&
                ` · ${formatDay(announcement.event_date)}`}
            </span>
            <Button
              size="xs"
              onClick={() => onChange(publishedAs(draft, announcement))}
            >
              Publish as this event
            </Button>
          </div>
        )}
        <label className={tick}>
          <Checkbox
            checked={draft.onHome}
            onCheckedChange={(checked) =>
              onChange(withOnHome(draft, checked === true))
            }
            className="size-5 bg-secondary-background"
          />
          Show on the home page
        </label>
        <label className={tick}>
          <Checkbox
            checked={draft.onTop}
            onCheckedChange={(checked) =>
              onChange(withOnTop(draft, checked === true))
            }
            className="size-5 bg-secondary-background"
          />
          On top, as the latest event
        </label>
        {draft.onHome && (
          <>
            <Field label="Date of the event">
              <Input
                type="date"
                value={draft.eventDate}
                onChange={(event) => set({ eventDate: event.target.value })}
              />
            </Field>
            <Field label="Place">
              <Input
                value={draft.place}
                maxLength={200}
                onChange={(event) => set({ place: event.target.value })}
              />
            </Field>
          </>
        )}
        <p className="text-xs">
          Its cover there: the photos with a star
          {draft.coverIds.length === 0 && '. With none, its first four'}
          {draft.monetized &&
            '. In a monetized link they are free samples: clean, and free to download'}
        </p>
      </PanelSection>

      <PanelSection className={link ? undefined : 'rounded-b-base'}>
        {/* a link shows photos: one without any cannot be kept */}
        <Button
          disabled={!unsaved || draft.photoIds.length === 0}
          onClick={onKeep}
        >
          {link ? 'Save changes' : 'Create link'}
        </Button>
        <Button variant="neutral" onClick={onLeave}>
          {unsaved ? 'Cancel' : `Back to ${folderName}`}
        </Button>
      </PanelSection>

      {/* only a link that exists can be revoked */}
      {link && (
        <PanelSection title="Danger" danger>
          <Button variant="danger" onClick={onRevoke}>
            Revoke link
          </Button>
        </PanelSection>
      )}
    </Panel>
  )
}
