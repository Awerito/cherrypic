const HOUR = 60 * 60 * 1000

/** how long a link lasts: milliseconds, null for ever, 'keep' for no change */
export type Lifetime = number | null | 'keep'

/** lifetimes offered for a link, null for no expiry */
const LIFETIMES: { label: string; duration: Lifetime }[] = [
  { label: 'Never expires', duration: null },
  { label: 'Expires in 1 hour', duration: HOUR },
  { label: 'Expires in 1 day', duration: 24 * HOUR },
  { label: 'Expires in 7 days', duration: 7 * 24 * HOUR },
  { label: 'Expires in 30 days', duration: 30 * 24 * HOUR },
]

interface LifetimeSelectProps {
  value: Lifetime
  onChange: (lifetime: Lifetime) => void
  /**
   * When given, a first option that leaves the end of the link where it is,
   * shown with this text.
   */
  keep?: string
}

/** Dropdown to choose how long a share link lasts from now. */
export function LifetimeSelect({ value, onChange, keep }: LifetimeSelectProps) {
  const options = keep
    ? [{ label: keep, duration: 'keep' as const }, ...LIFETIMES]
    : LIFETIMES
  return (
    <select
      aria-label="Link lifetime"
      // options are keyed by position because a duration can be null
      value={options.findIndex(({ duration }) => duration === value)}
      onChange={(event) =>
        onChange(options[Number(event.target.value)].duration)
      }
      className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 font-base"
    >
      {options.map(({ label }, index) => (
        <option key={label} value={index}>
          {label}
        </option>
      ))}
    </select>
  )
}
