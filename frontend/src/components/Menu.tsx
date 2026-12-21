import { Settings } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface MenuProps {
  /** what the button is called, read aloud. "More" when not given */
  label?: string
  /** what the button shows. A gear when not given */
  trigger?: ReactNode
  children: ReactNode
}

/**
 * A button, a gear unless told otherwise, that opens a list of actions
 * under it. A click anywhere, an action included, or Esc closes it.
 */
export function Menu({ label, trigger, children }: MenuProps) {
  const { t } = useTranslation()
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
        size={trigger ? 'default' : 'icon'}
        aria-label={label ?? t('admin.bar.more')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn(trigger ? 'px-3' : '[&_svg]:size-5')}
      >
        {trigger ?? <Settings />}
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
