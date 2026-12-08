import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** The column that stays in view beside the photos of a folder. */
export function Panel({ children }: { children: ReactNode }) {
  return (
    <aside className="sticky top-4 flex flex-col divide-y-2 divide-border rounded-base border-2 border-border bg-secondary-background shadow-shadow">
      {children}
    </aside>
  )
}

interface PanelSectionProps {
  /** the heading over the section, when it has one */
  title?: string
  /** the last section of a panel: what it holds destroys data */
  danger?: boolean
  className?: string
  children: ReactNode
}

/** One block of a panel, apart from the others. */
export function PanelSection({
  title,
  danger = false,
  className,
  children,
}: PanelSectionProps) {
  return (
    <section
      className={cn(
        'relative flex flex-col gap-2.5 p-3.5',
        danger && 'rounded-b-base bg-chart-2/15',
        className,
      )}
    >
      {title && (
        <h2 className="text-xs font-heading tracking-wider uppercase">
          {title}
        </h2>
      )}
      {children}
    </section>
  )
}
