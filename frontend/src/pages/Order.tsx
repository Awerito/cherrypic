import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '@/api/client'
import { getOrder } from '@/api/orders'
import { chip } from '@/components/AlbumCard'
import { TopBar } from '@/components/TopBar'
import { buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { pesos } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import type { Order as OrderData } from '@/types/order'

/** how often the page asks again while the payment or the ZIP is on its way */
const FOLLOW_EVERY = 2000

/** What each state of a purchase is called, its colour, and what it says. */
function told(order: OrderData) {
  if (order.status === 'paid')
    return order.download_url
      ? [
          'Paid',
          'bg-chart-4',
          'Thank you. Your photos are ready. Keep the address of this page: it is your link to them, for good',
        ]
      : ['Paid', 'bg-chart-4', 'Thank you. Your photos are being put together']
  if (order.status === 'pending')
    return [
      'Waiting for Flow',
      'bg-chart-3',
      'Your payment is not confirmed yet. This page follows it: no need to pay again',
    ]
  return [
    'Not paid',
    'bg-chart-2',
    'Flow did not take the payment. Nothing was charged',
  ]
}

/**
 * The page Flow sends a buyer back to: how the purchase stands, and, once
 * paid, the download of the photos bought. It follows the purchase until
 * there is nothing left to wait for.
 */
export function Order() {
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
          <h1 className="text-3xl">This purchase does not exist</h1>
        ) : (
          order && <Receipt order={order} />
        )}
      </main>
    </div>
  )
}

function Receipt({ order }: { order: OrderData }) {
  const [label, colour, text] = told(order)
  return (
    <section className="flex flex-col gap-4 rounded-base border-2 border-border bg-secondary-background p-7 shadow-shadow">
      <span className={cn(chip, 'self-start', colour)}>{label}</span>
      <h1 className="text-4xl">
        {plural(order.photo_count, 'photo')} of {order.title}
      </h1>
      <p>{pesos(order.amount)}</p>
      <p>{text}</p>
      {order.download_url && (
        <a
          href={order.download_url}
          className={cn(buttonVariants(), 'self-start')}
        >
          <Download />
          Download the {plural(order.photo_count, 'photo')}
        </a>
      )}
    </section>
  )
}
