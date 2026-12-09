import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { getPrices, setPrices } from '@/api/prices'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MINIMUM_AMOUNT, MINIMUM_PHOTOS, pesos, total } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import type { Prices } from '@/types/order'

/** A number field with what it counts beside it: $, photos, % */
function Field({
  label,
  value,
  onChange,
  before,
  after,
  className,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  before?: ReactNode
  after?: ReactNode
  className: string
}) {
  return (
    <label className={cn('flex flex-col gap-1 text-xs', className)}>
      {label}
      <span className="relative">
        {before && (
          <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm">
            {before}
          </span>
        )}
        <Input
          type="number"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className={cn(before && 'pl-6', after && 'pr-16')}
        />
        {after && (
          <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm opacity-60">
            {after}
          </span>
        )}
      </span>
    </label>
  )
}

/** Why prices cannot be saved, as the backend would refuse them. */
function refusal(prices: Prices): string | null {
  const low = [MINIMUM_PHOTOS, prices.discount_from].find(
    (photos) => total(prices, photos) < MINIMUM_AMOUNT,
  )
  if (low !== undefined)
    return `${low} photos would cost ${pesos(total(prices, low))}: Flow takes no payment under ${pesos(MINIMUM_AMOUNT)}`
  if (
    prices.price_per_photo < 1 ||
    prices.discount_from < MINIMUM_PHOTOS ||
    prices.discount_percent < 0 ||
    prices.discount_percent > 99
  )
    return `The discount starts at ${MINIMUM_PHOTOS} photos at least, and is under 100%`
  return null
}

/**
 * What photos cost, one setting for the whole site, over the page it is
 * opened from. Shows what a buyer would pay while the prices are changed.
 */
export function PricesDialog({ onClose }: { onClose: () => void }) {
  // as the server has them, and as the form holds them
  const [saved, setSaved] = useState<Prices | null>(null)
  const [prices, setFields] = useState<Prices | null>(null)

  useEffect(() => {
    getPrices().then((current) => {
      setSaved(current)
      setFields(current)
    })
  }, [])

  const set = (changed: Partial<Prices>) =>
    setFields((current) => current && { ...current, ...changed })

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const kept = await setPrices(prices!)
    setSaved(kept)
    setFields(kept)
  }

  const refused = prices && refusal(prices)
  const changed = JSON.stringify(prices) !== JSON.stringify(saved)
  // the fewest photos, the most without the discount, the fewest with it,
  // and twice that
  const sizes =
    prices &&
    [
      ...new Set([
        MINIMUM_PHOTOS,
        prices.discount_from - 1,
        prices.discount_from,
        prices.discount_from * 2,
      ]),
    ].filter((photos) => photos >= MINIMUM_PHOTOS)

  return (
    <dialog
      // a native modal dialog brings the backdrop, focus trap and Esc to close
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal()
      }}
      onClose={onClose}
      className="m-auto w-full max-w-xl rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow backdrop:bg-overlay"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl">Prices</h2>
            <p className="text-sm">
              One price for every monetized link. A purchase is of{' '}
              {MINIMUM_PHOTOS} photos at least
            </p>
          </div>
          <Button
            variant="neutral"
            size="icon-xs"
            aria-label="Close"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        {prices && sizes && (
          <>
            <form
              onSubmit={handleSubmit}
              className="flex flex-wrap items-end gap-3"
            >
              <Field
                label="Price per photo"
                value={prices.price_per_photo}
                onChange={(price_per_photo) => set({ price_per_photo })}
                before="$"
                className="w-36"
              />
              <Field
                label="Discount from"
                value={prices.discount_from}
                onChange={(discount_from) => set({ discount_from })}
                after="photos"
                className="w-36"
              />
              <Field
                label="Discount"
                value={prices.discount_percent}
                onChange={(discount_percent) => set({ discount_percent })}
                after="%"
                className="w-28"
              />
              <Button type="submit" disabled={!!refused || !changed}>
                Save
              </Button>
            </form>
            {/* what a buyer pays, as the prices stand in the form */}
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs">
                  <th className="border-b-2 border-border pb-1 font-heading">
                    A purchase of
                  </th>
                  <th className="border-b-2 border-border pb-1 text-right font-heading">
                    Costs
                  </th>
                </tr>
              </thead>
              <tbody>
                {sizes.map((photos) => {
                  const cost = total(prices, photos)
                  return (
                    <tr
                      key={photos}
                      className={cn(cost < MINIMUM_AMOUNT && 'bg-chart-2/30')}
                    >
                      <td className="border-b border-border/30 py-1.5">
                        {photos} photos
                        {photos >= prices.discount_from &&
                          prices.discount_percent > 0 && (
                            <span className="ml-2 rounded-base border-2 border-border bg-chart-3 px-1 text-xs">
                              −{prices.discount_percent}%
                            </span>
                          )}
                      </td>
                      <td className="border-b border-border/30 py-1.5 text-right tabular-nums">
                        {pesos(cost)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {refused && (
              <p role="alert" className="text-xs font-heading text-chart-2">
                {refused}
              </p>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
