import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { shareUrl } from '@/api/shares'
import { LinkPath, useCopyLink } from '@/components/CopyLink'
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
  const { t } = useTranslation()
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span>
        {label} <span className="opacity-60">{t('admin.link.optional')}</span>
      </span>
      {children}
    </label>
  )
}

/** The address of a link: to copy, or to open as a visitor gets it. */
function Address({ link }: { link: Share }) {
  const { t } = useTranslation()
  const { copied, copy } = useCopyLink(shareUrl(link))
  return (
    <>
      <LinkPath link={link} onCopy={copy} />
      <Button variant="neutral" onClick={copy}>
        {copied ? t('admin.copied') : t('admin.copy_link')}
      </Button>
      {/* the page a visitor gets, in a tab of its own */}
      <a
        href={shareUrl(link)}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ variant: 'neutral' })}
      >
        {t('admin.link.open')}
      </a>
    </>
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
  const { t } = useTranslation()
  const set = (fields: Partial<LinkDraft>) => onChange({ ...draft, ...fields })

  return (
    <Panel>
      <PanelSection
        title={link ? t('admin.link.panel') : t('admin.link.panel_new')}
      >
        {/* a link has an address to copy only once it exists */}
        {link && <Address link={link} />}
        <Field label={t('admin.link.title')}>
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
                ? t('admin.link.keep_expires', {
                    date: formatDate(link.expires_at),
                  })
                : t('admin.link.keep_never')
              : undefined
          }
        />
        <label className={tick}>
          <Checkbox
            checked={draft.monetized}
            onCheckedChange={(checked) => set({ monetized: checked === true })}
            className="size-5 bg-secondary-background"
          />
          {t('admin.link.monetized')}
        </label>
      </PanelSection>

      <PanelSection title={t('admin.bar.home')}>
        {/* offered until this link takes it */}
        {announcement && !draft.endsAnnouncement && (
          <div className="flex flex-col items-start gap-1.5 rounded-base border-2 border-border bg-chart-3 p-2 text-black">
            <span className="text-xs">
              {t('admin.link.announced')} <b>{announcement.name}</b>
              {announcement.event_date &&
                ` · ${formatDay(announcement.event_date)}`}
            </span>
            <Button
              size="xs"
              onClick={() => onChange(publishedAs(draft, announcement))}
            >
              {t('admin.link.publish_as')}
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
          {t('admin.link.show_on_home')}
        </label>
        <label className={tick}>
          <Checkbox
            checked={draft.onTop}
            onCheckedChange={(checked) =>
              onChange(withOnTop(draft, checked === true))
            }
            className="size-5 bg-secondary-background"
          />
          {t('admin.link.on_top')}
        </label>
        {draft.onHome && (
          <>
            <Field label={t('admin.event_date')}>
              <Input
                type="date"
                value={draft.eventDate}
                onChange={(event) => set({ eventDate: event.target.value })}
              />
            </Field>
            <Field label={t('admin.place')}>
              <Input
                value={draft.place}
                maxLength={200}
                onChange={(event) => set({ place: event.target.value })}
              />
            </Field>
          </>
        )}
        <p className="text-xs">
          {t('admin.link.cover_note')}
          {draft.coverIds.length === 0 && t('admin.link.cover_none')}
          {draft.monetized && t('admin.link.cover_monetized')}
        </p>
      </PanelSection>

      <PanelSection className={link ? undefined : 'rounded-b-base'}>
        {/* a link shows photos: one without any cannot be kept */}
        <Button
          disabled={!unsaved || draft.photoIds.length === 0}
          onClick={onKeep}
        >
          {link ? t('admin.link.save') : t('admin.link.create')}
        </Button>
        <Button variant="neutral" onClick={onLeave}>
          {unsaved
            ? t('common.cancel')
            : t('admin.link.back', { name: folderName })}
        </Button>
      </PanelSection>

      {/* only a link that exists can be revoked */}
      {link && (
        <PanelSection title={t('admin.section_danger')} danger>
          <Button variant="danger" onClick={onRevoke}>
            {t('admin.link.revoke')}
          </Button>
        </PanelSection>
      )}
    </Panel>
  )
}
