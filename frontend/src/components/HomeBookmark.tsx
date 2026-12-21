import { House } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** shape of a ribbon bookmark: a rectangle with a notch cut out of its bottom */
const NOTCHED = '[clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]'

/**
 * Bookmark hanging from the top edge of its positioned parent, marking a
 * folder that has a link on the public home page.
 */
export function HomeBookmark() {
  const { t } = useTranslation()
  return (
    // the outer shape is the black outline, the inner one the blue fill
    <span
      role="img"
      aria-label={t('admin.on_home')}
      className={`absolute top-0 left-4 h-11 w-8 bg-border ${NOTCHED}`}
    >
      <span
        className={`absolute inset-x-0.5 top-0 bottom-[3px] flex justify-center bg-main pt-1.5 ${NOTCHED}`}
      >
        <House className="size-4" strokeWidth={2.5} />
      </span>
    </span>
  )
}
