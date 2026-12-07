import type { Tint } from '@/types/photo'

/**
 * How far out a drop, the lamp or the wave stays solid before it fades, as a
 * share of its size: 0 fades from the centre, 1 is a hard edge.
 */
export const EDGE = 0.7

/** Draws the cells of a tint as the tiny picture they stand for, in memory. */
export function tintPicture(tint: Tint): OffscreenCanvas {
  const bytes = Uint8Array.from(atob(tint.data), (char) => char.charCodeAt(0))
  const pixels = new ImageData(tint.width, tint.height)
  for (let cell = 0; cell < tint.width * tint.height; cell++) {
    // three bytes per cell come in, four per pixel go out: the last is alpha
    pixels.data.set(
      [bytes[cell * 3], bytes[cell * 3 + 1], bytes[cell * 3 + 2], 255],
      cell * 4,
    )
  }
  const picture = new OffscreenCanvas(tint.width, tint.height)
  picture.getContext('2d')!.putImageData(pixels, 0, 0)
  return picture
}

/**
 * Sizes a canvas to `width` pixels across in the proportions of a tint, and
 * returns what is needed to paint on it. The canvas is coarse on purpose:
 * the tint is a blur, and the page stretches it over the photo.
 */
export function tintCanvas(
  canvas: HTMLCanvasElement,
  tint: Tint,
  width: number,
) {
  canvas.width = width
  canvas.height = Math.round((width * tint.height) / tint.width)
  return { ctx: canvas.getContext('2d')!, picture: tintPicture(tint) }
}

/** Paints a disc that is solid up to EDGE of its radius and fades after. */
export function paintDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  if (radius <= 0) return
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
  glow.addColorStop(EDGE, '#000')
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

/**
 * Turns whatever is painted on the canvas into the tint: the painted shape
 * stays, and its colour becomes that of the photo at each point.
 */
export function fillWithTint(
  ctx: CanvasRenderingContext2D,
  picture: OffscreenCanvas,
) {
  ctx.globalCompositeOperation = 'source-in'
  ctx.drawImage(picture, 0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.globalCompositeOperation = 'source-over'
}
