import { useTranslation } from 'react-i18next'
import { chip } from '@/components/AlbumCard'
import { cn } from '@/lib/utils'
import type { Order } from '@/types/order'

/** what each state of a purchase is called in the dictionary, and its colour */
const SHOWN = {
  paid: ['paid', 'bg-chart-4'],
  pending: ['pending', 'bg-chart-3'],
  rejected: ['not_paid', 'bg-chart-2'],
  cancelled: ['not_paid', 'bg-chart-2'],
} as const satisfies Record<Order['status'], [string, string]>

/** The label of where a purchase stands, the same to its buyer and the admin. */
export function PurchaseStatus({
  status,
  className,
}: {
  status: Order['status']
  className?: string
}) {
  const { t } = useTranslation()
  const [label, colour] = SHOWN[status]
  return (
    <span className={cn(chip, 'whitespace-nowrap', colour, className)}>
      {t(`status.${label}`)}
    </span>
  )
}
