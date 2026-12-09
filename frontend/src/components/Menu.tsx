import { Settings } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * A gear that opens a list of actions under it. A click anywhere, an action
 * included, or Esc closes it.
 */
export function Menu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const gear = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      // the gear's own click toggles it
      if (event.target instanceof Node && gear.current?.contains(event.target))
        return
      setOpen(false)
    }
    const closeOnEsc = (event: KeyboardEvent) =>
      event.key === 'Escape' && setOpen(false)
    document.addEventListener('click', close)
    document.addEventListener('keydown', closeOnEsc)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', closeOnEsc)
    }
  }, [open])

  return (
    <div className="relative">
      <Button
        ref={gear}
        variant="neutral"
        size="icon"
        aria-label="More"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="[&_svg]:size-5"
      >
        <Settings />
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-10 mt-3 flex w-48 flex-col rounded-base border-2 border-border bg-secondary-background text-sm shadow-shadow [&>*+*]:border-t-2 [&>*+*]:border-border"
        >
          {children}
        </div>
      )}
    </div>
  )
}

/** One action of a Menu. */
export function MenuItem({
  onClick,
  className,
  children,
}: {
  onClick: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={cn('px-4 py-2.5 text-left hover:bg-main', className)}
    >
      {children}
    </button>
  )
}
