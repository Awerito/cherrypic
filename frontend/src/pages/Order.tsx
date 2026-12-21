import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { ApiError } from '@/api/client'
import { getOrder } from '@/api/orders'
import { EventCard } from '@/components/EventCard'
import { PurchaseStatus } from '@/components/PurchaseStatus'
import { TopBar } from '@/components/TopBar'
import { buttonVariants } from '@/components/ui/button'
import { pesos } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import type { Order as OrderData } from '@/types/order'

/** how often the page asks again while the payment or the ZIP is on its way */
const FOLLOW_EVERY = 2000

/**
 * What the page tells the buyer of where their purchase stands: the name of
 * its text in the dictionary, under `order`.
 */
function told(order: OrderData) {
  if (order.status === 'paid') return order.download_url ? 'ready' : 'preparing'
  if (order.status === 'pending') return 'pending'
  return 'failed'
}

/**
 * The page Flow sends a buyer back to: how the purchase stands, and, once
 * paid, the download of the photos bought. It follows the purchase until
 * there is nothing left to wait for.
 */
export function Order() {
  const { t } = useTranslation()
  const { token } = useParams() as { token: string }
  const [order, setOrder] = useState<OrderData | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let timer: number
    async function follow() {
      try {
        const current = await getOrder(token)
        setOrder(current)
        const waiting =
          current.status === 'pending' ||
          (current.status === 'paid' && !current.download_url)
        if (waiting) timer = window.setTimeout(follow, FOLLOW_EVERY)
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        setMissing(true)
      }
    }
    follow()
    return () => clearTimeout(timer)
  }, [token])

  if (!order && !missing) return null
  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="mx-auto flex max-w-xl flex-col gap-5 p-6">
        {missing ? (
          <h1 className="text-3xl">{t('order.missing')}</h1>
        ) : (
          order && <Receipt order={order} />
        )}
      </main>
    </div>
  )
}

function Receipt({ order }: { order: OrderData }) {
  const { t } = useTranslation()
  return (
    <EventCard>
      <PurchaseStatus status={order.status} className="self-start" />
      <h1 className="text-4xl">
        {t('order.title', {
          photos: t('count.photos', { count: order.photo_count }),
          title: order.title,
        })}
      </h1>
      <p>{pesos(order.amount)}</p>
      <p>{t(`order.${told(order)}`)}</p>
      {order.download_url && (
        <a
          href={order.download_url}
          className={cn(buttonVariants(), 'self-start')}
        >
          <Download />
          {t('order.download', { count: order.photo_count })}
        </a>
      )}
    </EventCard>
  )
}
