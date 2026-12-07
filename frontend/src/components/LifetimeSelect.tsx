const HOUR = 60 * 60 * 1000

/** lifetimes offered for a new link, in milliseconds, null for no expiry */
const LIFETIMES = [
  { label: 'Never expires', duration: null },
  { label: 'Expires in 1 hour', duration: HOUR },
  { label: 'Expires in 1 day', duration: 24 * HOUR },
  { label: 'Expires in 7 days', duration: 7 * 24 * HOUR },
  { label: 'Expires in 30 days', duration: 30 * 24 * HOUR },
]

interface LifetimeSelectProps {
  /** chosen lifetime in milliseconds, null for a link that never expires */
  value: number | null
  onChange: (lifetime: number | null) => void
}

/** Dropdown to choose how long a new share link lasts. */
export function LifetimeSelect({ value, onChange }: LifetimeSelectProps) {
  return (
    <select
      aria-label="Link lifetime"
      // options are keyed by position because a duration can be null
      value={LIFETIMES.findIndex(({ duration }) => duration === value)}
      onChange={(event) =>
        onChange(LIFETIMES[Number(event.target.value)].duration)
      }
      className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 font-base"
    >
      {LIFETIMES.map(({ label }, index) => (
        <option key={label} value={index}>
          {label}
        </option>
      ))}
    </select>
  )
}
