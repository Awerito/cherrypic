/** photos a cover shows at once */
export const PLACES = 4

/**
 * How much of the width of a cover one unit of aspect ratio takes in a row.
 * A row is as tall as 28.4% of the width of the cover: the proportions of
 * the folder card of the admin, 19rem wide with rows of 5.4rem.
 */
const ROW = 0.284

/**
 * Tells whether photos of the given aspect ratios share one tall row
 * instead of two. One or two cannot fill two rows, and neither can photos
 * narrow enough to all fit in the first: the second row would stay empty.
 */
export function sharesOneRow(ratios: number[]): boolean {
  const total = ratios.reduce((sum, ratio) => sum + ratio, 0)
  return ratios.length <= 2 || total * ROW <= 1
}

/**
 * Tells how many of the photos of a cover in two rows go in the first one,
 * given their aspect ratios: the split that leaves the two rows closest in
 * width, so neither is stretched and cut to fill its line.
 */
export function firstRowCount(ratios: number[]): number {
  const total = ratios.reduce((sum, ratio) => sum + ratio, 0)
  // how much wider the first row is than the second, for each split
  const gaps = ratios.slice(1).map((_, at) => {
    const first = ratios.slice(0, at + 1).reduce((sum, ratio) => sum + ratio, 0)
    return Math.abs(2 * first - total)
  })
  return gaps.indexOf(Math.min(...gaps)) + 1
}

/**
 * Picks the place a photo coming into a cover goes to: one of the places
 * whose shape is closest to its own, so it is cut as little as can be.
 * placeRatios are the aspect ratios of the places, and pick chooses among
 * the equally good ones, given how many there are.
 */
export function placeFor(
  placeRatios: number[],
  photoRatio: number,
  pick: (count: number) => number,
): number {
  // how far apart two shapes are, the same for twice as wide as half as wide
  const misfits = placeRatios.map((ratio) =>
    Math.abs(Math.log(ratio / photoRatio)),
  )
  const least = Math.min(...misfits)
  const fitting = misfits.flatMap((misfit, place) =>
    misfit - least < 0.01 ? [place] : [],
  )
  return fitting[pick(fitting.length)]
}
