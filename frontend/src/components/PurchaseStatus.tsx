import { chip } from '@/components/AlbumCard'
import { cn } from '@/lib/utils'
import type { Order } from '@/types/order'

/** what each state of a purchase is called, and its colour */
const SHOWN: Record<Order['status'], [string, string]> = {
  paid: ['Paid', 'bg-chart-4'],
  pending: ['Waiting for Flow', 'bg-chart-3'],
  rejected: ['Not paid', 'bg-chart-2'],
  cancelled: ['Not paid', 'bg-chart-2'],
}

/** The label of where a purchase stands, the same to its buyer and the admin. */
export function PurchaseStatus({
  status,
  className,
}: {
  status: Order['status']
  className?: string
}) {
  const [label, colour] = SHOWN[status]
  return (
    <span className={cn(chip, 'whitespace-nowrap', colour, className)}>
      {label}
    </span>
  )
}
