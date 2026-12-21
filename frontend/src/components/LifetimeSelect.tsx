import { useTranslation } from 'react-i18next'

const HOUR = 60 * 60 * 1000

/** how long a link lasts: milliseconds, null for ever, 'keep' for no change */
export type Lifetime = number | null | 'keep'

/**
 * lifetimes offered for a link, null for no expiry, each by the name of its
 * text in the dictionary
 */
const LIFETIMES = [
  { name: 'never', duration: null },
  { name: 'hour', duration: HOUR },
  { name: 'day', duration: 24 * HOUR },
  { name: 'week', duration: 7 * 24 * HOUR },
  { name: 'month', duration: 30 * 24 * HOUR },
] as const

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
  const { t } = useTranslation()
  const offered: { label: string; duration: Lifetime }[] = LIFETIMES.map(
    ({ name, duration }) => ({
      label: t(`admin.lifetime.${name}`),
      duration,
    }),
  )
  const options = keep
    ? [{ label: keep, duration: 'keep' as const }, ...offered]
    : offered
  return (
    <select
      aria-label={t('admin.lifetime.label')}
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
