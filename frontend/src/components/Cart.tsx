import { ShoppingCart, X } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@/api/client'
import { createOrder } from '@/api/orders'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MINIMUM_PHOTOS, pesos, total } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import type { Prices } from '@/types/order'
import type { GalleryPhoto } from '@/types/photo'

/** How a cart stands: what it costs, and what is still missing. */
function standing(prices: Prices, count: number, t: TFunction) {
  const toDiscount = prices.discount_from - count
  const percent = prices.discount_percent
  const note =
    count < MINIMUM_PHOTOS
      ? t('cart.pick_more', {
          missing: MINIMUM_PHOTOS - count,
          minimum: MINIMUM_PHOTOS,
        })
      : toDiscount > 0
        ? t('cart.to_discount', { count: toDiscount, percent })
        : t('cart.discount', { percent })
  return {
    amount: total(prices, count),
    note,
    ready: count >= MINIMUM_PHOTOS,
    discounted: count >= prices.discount_from,
  }
}

/**
 * How far a cart is from the least to buy, and from the discount: a bar
 * that fills, yellow under the least, blue on its way, green at the discount.
 */
function Meter({ prices, count }: { prices: Prices; count: number }) {
  const goal = Math.max(prices.discount_from, MINIMUM_PHOTOS)
  const at = (photos: number) => `${Math.min(photos / goal, 1) * 100}%`
  return (
    <div className="relative h-5 w-full rounded-base border-2 border-border bg-background">
      <div
        className={cn(
          'h-full transition-all',
          count < MINIMUM_PHOTOS
            ? 'bg-chart-3'
            : count < goal
              ? 'bg-main'
              : 'bg-chart-4',
        )}
        style={{ width: at(count) }}
      />
      {/* where the least a purchase holds is reached */}
      <span
        className="absolute inset-y-0 border-l-2 border-border"
        style={{ left: at(MINIMUM_PHOTOS) }}
      />
    </div>
  )
}

/** The discount, as a sticker once the cart has it. */
function Sticker({ prices }: { prices: Prices }) {
  return (
    <span className="-rotate-6 border-2 border-border bg-chart-2 px-2 py-0.5 text-sm font-heading text-black">
      −{prices.discount_percent}%
    </span>
  )
}

interface CartButtonProps {
  prices: Prices
  count: number
  onOpen: () => void
}

/** The cart in the top bar: what it holds and costs. It opens the drawer. */
export function CartButton({ prices, count, onOpen }: CartButtonProps) {
  const { t } = useTranslation()
  const { amount, note, discounted } = standing(prices, count, t)
  const photos = t('count.photos', { count })
  return (
    <div className="flex items-center gap-3">
      {/* not on a phone, where the bar has room for the button alone: the
          drawer shows both */}
      <div className="hidden items-center gap-3 sm:flex">
        {discounted && <Sticker prices={prices} />}
        {count > 0 && (
          <div className="w-28" title={note}>
            <Meter prices={prices} count={count} />
          </div>
        )}
      </div>
      <Button
        variant={count ? 'default' : 'neutral'}
        onClick={onOpen}
        title={note}
        aria-label={t('cart.label', { photos })}
      >
        <ShoppingCart />
        <b>{photos}</b>
        {count > 0 && (
          <span className="border-l-2 border-border pl-2">{pesos(amount)}</span>
        )}
      </Button>
    </div>
  )
}

interface CartDrawerProps {
  /** where the photos are sold: the token of the link */
  token: string
  prices: Prices
  /** the photos in the cart, in the order the album shows them */
  photos: GalleryPhoto[]
  onRemove: (photoId: string) => void
  onEmpty: () => void
  onClose: () => void
}

/**
 * The cart, in a drawer that slides from the right: its photos, each taken
 * out by a click, what they cost, and the way to buy them.
 */
export function CartDrawer({
  token,
  prices,
  photos,
  onRemove,
  onEmpty,
  onClose,
}: CartDrawerProps) {
  const [buying, setBuying] = useState(false)
  const { t } = useTranslation()
  const count = photos.length
  const { amount, note, ready, discounted } = standing(prices, count, t)
  const counted = t('count.photos', { count })
  return (
    // a click on the dim backdrop, outside the drawer, closes it
    <div
      className="fixed inset-0 z-30 bg-overlay"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <aside className="absolute inset-y-0 right-0 flex w-96 max-w-full flex-col gap-4 overflow-x-hidden border-l-2 border-border bg-secondary-background p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl">{t('cart.title')}</h2>
          <Button
            variant="neutral"
            size="icon"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        {count ? (
          <>
            <div className="flex items-baseline justify-between text-sm">
              <span>{counted}</span>
              <button
                type="button"
                onClick={onEmpty}
                className="cursor-pointer text-xs underline"
              >
                {t('cart.empty')}
              </button>
            </div>
            <ul className="grid grid-cols-4 gap-3 overflow-y-auto">
              {photos.map((photo) => (
                <li key={photo.id}>
                  {/* the whole photo takes it out: pointed at, it turns
                      light red under an x, a colour the black and white
                      preview cannot hide */}
                  <button
                    type="button"
                    aria-label={t('cart.take_out', {
                      filename: photo.filename,
                    })}
                    onClick={() => onRemove(photo.id)}
                    className="group relative block w-full cursor-pointer overflow-hidden rounded-base border-2 border-border"
                  >
                    <img
                      src={photo.thumb_url}
                      alt=""
                      className="aspect-square w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-chart-2/60 text-black opacity-0 transition-opacity group-hover:opacity-100">
                      <X className="size-8" strokeWidth={3} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm">{t('cart.hint')}</p>
        )}
        <span className="grow" />
        <Meter prices={prices} count={count} />
        <p className="text-sm">{note}</p>
        <div className="flex items-center gap-3">
          <b className="text-2xl">
            {counted} · {pesos(amount)}
          </b>
          {discounted && <Sticker prices={prices} />}
        </div>
        <Button disabled={!ready} onClick={() => setBuying(true)}>
          {t('cart.buy')}
        </Button>
      </aside>
      {buying && (
        <Checkout
          token={token}
          photoIds={photos.map(({ id }) => id)}
          amount={amount}
          onCancel={() => setBuying(false)}
        />
      )}
    </div>
  )
}

interface CheckoutProps {
  token: string
  photoIds: string[]
  amount: number
  onCancel: () => void
}

/** What is asked before going to Flow: where to send the receipt. */
function Checkout({ token, photoIds, amount, onCancel }: CheckoutProps) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [failed, setFailed] = useState(false)
  const [sending, setSending] = useState(false)
  // drawn once for this purchase: a second click or a retry hands back the
  // purchase opened first, and pays nothing twice
  const [key] = useState(() => crypto.randomUUID())

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    try {
      const started = await createOrder(token, {
        photo_ids: photoIds,
        email,
        key,
      })
      location.assign(started.pay_url)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setFailed(true)
      setSending(false)
    }
  }

  return (
    <Modal
      title={t('cart.checkout_title', {
        photos: t('count.photos', { count: photoIds.length }),
      })}
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p>{t('cart.checkout_text', { amount: pesos(amount) })}</p>
        <label className="flex flex-col gap-1 text-sm">
          {t('cart.email')}
          <Input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {failed && <p className="text-sm text-chart-2">{t('cart.failed')}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="neutral" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={sending}>
            {t('cart.pay', { amount: pesos(amount) })}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
