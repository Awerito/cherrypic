import { ShoppingCart, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ApiError } from '@/api/client'
import { createOrder } from '@/api/orders'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { plural } from '@/lib/format'
import { MINIMUM_PHOTOS, pesos, total } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import type { Prices } from '@/types/order'
import type { GalleryPhoto } from '@/types/photo'

/** How a cart stands: what it costs, and what is still missing. */
function standing(prices: Prices, count: number) {
  const toDiscount = prices.discount_from - count
  const note =
    count < MINIMUM_PHOTOS
      ? `Pick ${MINIMUM_PHOTOS - count} more: a purchase holds ${MINIMUM_PHOTOS} photos at least`
      : toDiscount > 0
        ? `${plural(toDiscount, 'photo')} more and every one is ${prices.discount_percent}% off`
        : `${prices.discount_percent}% off every photo`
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
  const { amount, note, discounted } = standing(prices, count)
  return (
    <div className="flex items-center gap-3">
      {discounted && <Sticker prices={prices} />}
      {count > 0 && (
        <div className="w-28" title={note}>
          <Meter prices={prices} count={count} />
        </div>
      )}
      <Button
        variant={count ? 'default' : 'neutral'}
        onClick={onOpen}
        title={note}
        aria-label={`Cart, ${plural(count, 'photo')}`}
      >
        <ShoppingCart />
        <b>{plural(count, 'photo')}</b>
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
  const count = photos.length
  const { amount, note, ready, discounted } = standing(prices, count)
  return (
    // a click on the dim backdrop, outside the drawer, closes it
    <div
      className="fixed inset-0 z-30 bg-overlay"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <aside className="absolute inset-y-0 right-0 flex w-96 flex-col gap-4 overflow-x-hidden border-l-2 border-border bg-secondary-background p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl">Your cart</h2>
          <Button
            variant="neutral"
            size="icon"
            aria-label="Close"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        {count ? (
          <>
            <div className="flex items-baseline justify-between text-sm">
              <span>{plural(count, 'photo')}</span>
              <button
                type="button"
                onClick={onEmpty}
                className="cursor-pointer text-xs underline"
              >
                Empty the cart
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
                    aria-label={`Take ${photo.filename} out`}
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
          <p className="text-sm">Tick photos of the album to put them here</p>
        )}
        <span className="grow" />
        <Meter prices={prices} count={count} />
        <p className="text-sm">{note}</p>
        <div className="flex items-center gap-3">
          <b className="text-2xl">
            {plural(count, 'photo')} · {pesos(amount)}
          </b>
          {discounted && <Sticker prices={prices} />}
        </div>
        <Button disabled={!ready} onClick={() => setBuying(true)}>
          Buy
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
    <dialog
      // a native modal dialog brings the backdrop, focus trap and Esc to cancel
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal()
      }}
      onClose={onCancel}
      className="m-auto w-full max-w-md rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow backdrop:bg-overlay"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <h2 className="text-xl">Buy {plural(photoIds.length, 'photo')}</h2>
        <p>
          {pesos(amount)}, paid at Flow. You get the originals: full size, full
          colour, no mark
        </p>
        <label className="flex flex-col gap-1 text-sm">
          Your email, for the receipt
          <Input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {failed && (
          <p className="text-sm text-chart-2">
            The payment could not be opened. Try again in a moment
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="neutral" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={sending}>
            Pay {pesos(amount)} at Flow
          </Button>
        </div>
      </form>
    </dialog>
  )
}
