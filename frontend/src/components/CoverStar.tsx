import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

interface CoverStarProps {
  /** names the photo for screen readers */
  filename: string
  /** whether the photo is on the cover */
  starred: boolean
  /** when given, the star is a button that asks to put the photo on the cover or take it off */
  onToggle?: () => void
}

/**
 * The star of a photo: lit when the photo is on the cover of a link. A
 * button where the cover is being chosen, a plain mark where it is only
 * pointed out.
 */
export function CoverStar({ filename, starred, onToggle }: CoverStarProps) {
  const { t } = useTranslation()
  const look = cn(
    'grid size-7 place-items-center border-2 border-border',
    starred
      ? 'bg-chart-3 text-black'
      : 'bg-secondary-background text-foreground/25',
  )
  const star = (
    <Star className="size-4" fill={starred ? 'currentColor' : 'none'} />
  )
  if (!onToggle) {
    return (
      <span
        role="img"
        aria-label={t('admin.star.on_cover', { filename })}
        className={look}
      >
        {star}
      </span>
    )
  }
  return (
    <button
      type="button"
      aria-label={t('admin.star.cover_photo', { filename })}
      aria-pressed={starred}
      onClick={onToggle}
      className={cn(look, 'cursor-pointer')}
    >
      {star}
    </button>
  )
}
