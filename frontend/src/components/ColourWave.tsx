import { useEffect, useRef } from 'react'
import { EDGE, fillWithTint, tintCanvas } from '@/lib/tint'
import type { Tint } from '@/types/photo'

/** seconds the wave takes to cross the photo */
const CROSSING = 5
/** how wide the wave is, as a share of the diagonal of the photo */
const WIDTH = 0.2
/** how far its edges ripple, as a share of the diagonal of the photo */
const RIPPLE = 0.1
/** radians the wave is tilted from vertical */
const TILT = 0.5
/** pixels of each slice the wave is painted in */
const SLICE = 6

/**
 * Colour that washes over a black and white photo: a diagonal band of its
 * tint crosses it again and again, its edges rippling like water. For
 * screens without a mouse to point with. Goes over the photo, inside a
 * positioned parent.
 */
export function ColourWave({ tint }: { tint: Tint }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current!
    const { ctx, picture } = tintCanvas(element, tint, 600)
    const { width, height } = element
    // half the diagonal: far enough from the centre to clear every corner
    const reach = Math.hypot(width, height) / 2
    const band = 2 * reach * WIDTH
    const ripple = 2 * reach * RIPPLE
    // each edge fades over this share of the band, the middle is solid
    const soft = (1 - EDGE) / 2
    let frame = 0

    function draw(ms: number) {
      const now = ms / 1000
      // 0 when the band is about to enter, 1 when it has just left
      const progress = (now / CROSSING) % 1
      // where the leading edge of the band is, measured along its travel
      const front = -reach + progress * (2 * reach + band + 2 * ripple) - ripple

      ctx.clearRect(0, 0, width, height)
      ctx.save()
      // from here on x runs along the travel of the band and y along the band
      ctx.translate(width / 2, height / 2)
      ctx.rotate(TILT)
      // the band is painted in thin slices, each pushed forward or back by a
      // sine that moves with time: that is what makes its edges ripple
      for (let y = -reach; y < reach; y += SLICE) {
        const x = front + ripple * Math.sin(y / (reach / 3) + now * 2)
        const wash = ctx.createLinearGradient(x - band, 0, x, 0)
        wash.addColorStop(0, 'transparent')
        wash.addColorStop(soft, '#000')
        wash.addColorStop(1 - soft, '#000')
        wash.addColorStop(1, 'transparent')
        ctx.fillStyle = wash
        // one extra pixel of height so slices leave no seams between them
        ctx.fillRect(x - band, y, band, SLICE + 1)
      }
      ctx.restore()
      fillWithTint(ctx, picture)
      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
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
