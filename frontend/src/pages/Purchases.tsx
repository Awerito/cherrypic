import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { orderUrl } from '@/api/orders'
import { listPurchases } from '@/api/purchases'
import { useCopyLink } from '@/components/CopyLink'
import { PurchaseStatus } from '@/components/PurchaseStatus'
import { Button, buttonVariants } from '@/components/ui/button'
import { pesos } from '@/lib/pricing'
import type { Purchase } from '@/types/order'

const when = (timestamp: string) =>
  new Date(timestamp).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

const HEADS = ['When', 'Album', 'Photos', 'Amount', 'Buyer', 'Status', '']
// the columns of numbers line up on the right
const NUMBERS = new Set(['Photos', 'Amount'])

/**
 * What the admin does with a purchase: copy the link of its page, to hand
 * it again to a buyer who lost it, and download what was paid for.
 */
function Actions({ purchase }: { purchase: Purchase }) {
  const { copied, copy } = useCopyLink(orderUrl(purchase.token))
  return (
    <span className="flex justify-end gap-2">
      <Button variant="neutral" size="xs" onClick={copy}>
        {copied ? 'Copied' : 'Copy link'}
      </Button>
      {purchase.download_url && (
        <a
          href={purchase.download_url}
          className={buttonVariants({ variant: 'neutral', size: 'xs' })}
        >
          <Download />
          Download
        </a>
      )}
    </span>
  )
}

/** Every purchase, paid or not, the newest first, and what was collected. */
export function Purchases() {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)

  useEffect(() => {
    listPurchases().then(setPurchases)
  }, [])

  if (!purchases) return null
  const paid = purchases.filter(({ status }) => status === 'paid')
  const waiting = purchases.filter(({ status }) => status === 'pending').length
  const collected = paid.reduce((sum, { amount }) => sum + amount, 0)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl">Purchases</h1>
      <p>
        <b>
          {paid.length} paid · {pesos(collected)}
        </b>
        {waiting > 0 && ` · ${waiting} waiting for Flow`}
      </p>
      <div className="overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow">
        {purchases.length === 0 ? (
          <p className="p-4">No purchases yet</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs">
                {HEADS.map((head) => (
                  <th
                    key={head}
                    className={`border-b-2 border-border px-3 py-2 font-heading ${NUMBERS.has(head) ? 'text-right' : ''}`}
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {purchases.map((purchase) => (
                <tr
                  key={purchase.token}
                  className="border-b border-border/30 last:border-0"
                >
                  <td className="px-3 py-2 whitespace-nowrap">
                    {when(purchase.created_at)}
                  </td>
                  <td className="px-3 py-2 font-heading">{purchase.title}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {purchase.photo_count}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {pesos(purchase.amount)}
                  </td>
                  <td
                    className="max-w-36 truncate px-3 py-2"
                    title={purchase.email}
                  >
                    {purchase.email}
                  </td>
                  <td className="px-3 py-2">
                    <PurchaseStatus status={purchase.status} />
                  </td>
                  <td className="px-3 py-2">
                    <Actions purchase={purchase} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
