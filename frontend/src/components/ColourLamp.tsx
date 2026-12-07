import { useEffect, useRef } from 'react'
import { fillWithTint, paintDisc, tintCanvas } from '@/lib/tint'
import type { Tint } from '@/types/photo'

/** radius of the lamp, as a share of the longest side of the photo */
const SIZE = 0.2

/**
 * Colour that follows the mouse over a black and white photo, like a lamp:
 * the tint of the photo shows in a circle around the pointer. Goes over the
 * photo, inside the positioned parent the pointer is tracked on.
 */
export function ColourLamp({ tint }: { tint: Tint }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current!
    const area = element.parentElement!
    const { ctx, picture } = tintCanvas(element, tint, 600)
    const { width, height } = element

    function light(event: PointerEvent) {
      const box = element.getBoundingClientRect()
      const x = ((event.clientX - box.left) / box.width) * width
      const y = ((event.clientY - box.top) / box.height) * height
      ctx.clearRect(0, 0, width, height)
      paintDisc(ctx, x, y, Math.max(width, height) * SIZE)
      fillWithTint(ctx, picture)
    }
    const goDark = () => ctx.clearRect(0, 0, width, height)

    area.addEventListener('pointermove', light)
    area.addEventListener('pointerleave', goDark)
    return () => {
      area.removeEventListener('pointermove', light)
      area.removeEventListener('pointerleave', goDark)
    }
  }, [tint])

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      // inset-0.5: inside the 2px border of the photo.
      // mix-blend-color: keeps the light of the photo below, adds only tint
      className="pointer-events-none absolute inset-0.5 size-[calc(100%-4px)] mix-blend-color"
    />
  )
}
