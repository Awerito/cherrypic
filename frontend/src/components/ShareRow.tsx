import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { shareUrl } from '@/api/shares'
import { LinkPath, useCopyLink } from '@/components/CopyLink'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import type { Share } from '@/types/share'

interface ShareRowProps {
  share: Share
  /** tags the link as the one made last */
  isNew: boolean
  /** fires when the mouse enters the row */
  onHover: () => void
}

/**
 * One share link in the folder panel: its short path, what it shares, until
 * when and where it stands. Clicking the path or "Copy link" copies the full
 * URL, and "Open" leads to the page that changes the link.
 */
export function ShareRow({ share, isNew, onHover }: ShareRowProps) {
  const { t } = useTranslation()
  const { copied, copy } = useCopyLink(shareUrl(share))

  return (
    <li
      className="flex flex-col gap-1 rounded-base px-1.5 py-1.5 hover:bg-background"
      onMouseEnter={onHover}
    >
      <LinkPath link={share} onCopy={copy}>
        {isNew && (
          <span className="mr-1.5 inline-block rounded-base border-2 border-border bg-main px-1 no-underline">
            {t('admin.row.new')}
          </span>
        )}
      </LinkPath>
      <span className="text-xs">
        {share.title && (
          <>
            <b>{share.title}</b>
            {' · '}
          </>
        )}
        {t('count.photos', { count: share.photo_count })}
        {' · '}
        {share.expires_at
          ? t('admin.card.expires', { date: formatDate(share.expires_at) })
          : t('admin.card.never_expires')}
        {share.monetized && (
          <>
            {' · '}
            <b>{t('admin.row.monetized')}</b>
          </>
        )}
        {share.on_home && (
          <>
            {' · '}
            <b>
              {share.on_top ? t('admin.row.on_top') : t('admin.card.on_home')}
            </b>
          </>
        )}
      </span>
      <span className="flex gap-2">
        <Button variant="neutral" size="xs" onClick={copy}>
          {copied ? t('admin.copied') : t('admin.copy_link')}
        </Button>
        <Link
          to={`links/${share.id}`}
          className={buttonVariants({ variant: 'neutral', size: 'xs' })}
        >
          {t('admin.row.open')}
        </Link>
      </span>
    </li>
  )
}
