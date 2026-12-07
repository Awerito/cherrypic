import { useEffect, useRef } from 'react'
import { fillWithTint, paintDisc, tintCanvas } from '@/lib/tint'
import type { Tint } from '@/types/photo'

/** seconds between two drops, on average */
const GAP = 0.9
/** seconds a drop takes to spread and fade away */
const LIFE = 1.4
/** how wide a drop spreads, as a share of the width of the photo */
const SIZE = 0.35

interface Drop {
  /** where it landed, as fractions of the photo */
  x: number
  y: number
  /** when it landed, in seconds */
  start: number
  /** how wide this one spreads, as a share of the width of the photo */
  size: number
}

/**
 * Seconds until the next drop: mostly short waits, now and then a long one.
 * That is what keeps the photos of a grid from falling into a shared rhythm.
 */
const nextGap = () => -Math.log(1 - Math.random()) * GAP

/**
 * Colour that rains on a black and white photo: drops of its tint land at
 * random, spread and fade. Goes over the photo, inside a positioned parent.
 */
export function ColourRain({ tint }: { tint: Tint }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current!
    const { ctx, picture } = tintCanvas(element, tint, 200)
    const { width, height } = element
    let drops: Drop[] = []
    // when the next drop lands, and the animation frame asked for, if any
    let next = 0
    let frame = 0

    function draw(ms: number) {
      const now = ms / 1000
      if (now >= next) {
        // each drop lands somewhere else, and is 0.7 to 1.3 times SIZE
        const size = SIZE * (0.7 + Math.random() * 0.6)
        drops.push({ x: Math.random(), y: Math.random(), start: now, size })
        next = now + nextGap()
      }
      drops = drops.filter((drop) => now - drop.start < LIFE)
      ctx.clearRect(0, 0, width, height)
      for (const drop of drops) {
        // 0 when the drop lands, 1 when it is gone
        const age = (now - drop.start) / LIFE
        // spreads fast at first and slows down, as a ripple does
        const spread = 1 - (1 - age) ** 3
        // full colour while it spreads, fading over its second half
        ctx.globalAlpha = Math.min(1, (1 - age) * 2)
        paintDisc(
          ctx,
          drop.x * width,
          drop.y * height,
          width * drop.size * spread,
        )
      }
      ctx.globalAlpha = 1
      fillWithTint(ctx, picture)
      frame = requestAnimationFrame(draw)
    }

    // it only rains on photos that are on screen: a long gallery would
    // otherwise repaint hundreds of canvases nobody is looking at
    const onScreen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (!entry.isIntersecting) return
      next = performance.now() / 1000 + nextGap()
      frame = requestAnimationFrame(draw)
    })
    onScreen.observe(element)
    return () => {
      onScreen.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [tint])

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      // mix-blend-color: keeps the light of the photo below, adds only tint.
      // object-cover: cropped exactly as the thumbnail under it is
      className="pointer-events-none absolute inset-0 size-full object-cover mix-blend-color"
    />
  )
}
