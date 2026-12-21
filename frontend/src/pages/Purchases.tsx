import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { orderUrl } from '@/api/orders'
import { listPurchases } from '@/api/purchases'
import { useCopyLink } from '@/components/CopyLink'
import { PurchaseStatus } from '@/components/PurchaseStatus'
import { Button, buttonVariants } from '@/components/ui/button'
import { pesos } from '@/lib/pricing'
import type { Purchase } from '@/types/order'

const when = (timestamp: string, language?: string) =>
  new Date(timestamp).toLocaleString(language, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

/** the columns that have a name, as the dictionary knows them */
const HEADS = ['when', 'album', 'photos', 'amount', 'buyer', 'status'] as const
// the columns of numbers line up on the right
const NUMBERS = new Set<string>(['photos', 'amount'])

/**
 * What the admin does with a purchase: copy the link of its page, to hand
 * it again to a buyer who lost it, and download what was paid for.
 */
function Actions({ purchase }: { purchase: Purchase }) {
  const { t } = useTranslation()
  const { copied, copy } = useCopyLink(orderUrl(purchase.token))
  return (
    <span className="flex justify-end gap-2">
      <Button variant="neutral" size="xs" onClick={copy}>
        {copied ? t('admin.copied') : t('admin.copy_link')}
      </Button>
      {purchase.download_url && (
        <a
          href={purchase.download_url}
          className={buttonVariants({ variant: 'neutral', size: 'xs' })}
        >
          <Download />
          {t('admin.purchases.download')}
        </a>
      )}
    </span>
  )
}

/** Every purchase, paid or not, the newest first, and what was collected. */
export function Purchases() {
  const { t, i18n } = useTranslation()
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
      <h1 className="text-3xl">{t('admin.bar.purchases')}</h1>
      <p>
        <b>
          {t('admin.purchases.paid', { paid: paid.length })} ·{' '}
          {pesos(collected)}
        </b>
        {waiting > 0 && ` · ${t('admin.purchases.waiting', { waiting })}`}
      </p>
      <div className="overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow">
        {purchases.length === 0 ? (
          <p className="p-4">{t('admin.purchases.none')}</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs">
                {HEADS.map((head) => (
                  <th
                    key={head}
                    className={`border-b-2 border-border px-3 py-2 font-heading ${NUMBERS.has(head) ? 'text-right' : ''}`}
                  >
                    {t(`admin.purchases.heads.${head}`)}
                  </th>
                ))}
                {/* over the buttons of each purchase */}
                <th className="border-b-2 border-border" />
              </tr>
            </thead>
            <tbody>
              {purchases.map((purchase) => (
                <tr
                  key={purchase.token}
                  className="border-b border-border/30 last:border-0"
                >
                  <td className="px-3 py-2 whitespace-nowrap">
                    {when(purchase.created_at, i18n.resolvedLanguage)}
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
