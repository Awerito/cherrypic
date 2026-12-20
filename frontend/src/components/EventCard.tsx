import type { ReactNode } from 'react'

/** The card that tells what an event, or a purchase of it, is. */
export function EventCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col justify-center gap-4 rounded-base border-2 border-border bg-secondary-background p-7 shadow-shadow">
      {children}
    </div>
  )
}

/**
 * An event told large: its card beside its cover, which takes 65% of the
 * width, its height following from that.
 */
export function EventHead({
  card,
  cover,
}: {
  card: ReactNode
  cover: ReactNode
}) {
  return (
    // grid-cols-1: one column no wider than the screen, however long a word
    // of the title is
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_65%]">
      <EventCard>{card}</EventCard>
      {cover}
    </section>
  )
}
