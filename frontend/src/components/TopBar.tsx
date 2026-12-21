import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { LanguageMenu } from '@/components/LanguageMenu'
import { Logo } from '@/components/Logo'

/**
 * The bar over every public page, leading back to the home page. It stays
 * in view as the page scrolls, with what a page puts at its right, such as
 * the cart.
 */
export function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-18 items-center justify-between border-b-2 border-border bg-secondary-background px-4 sm:px-6">
      <Link to="/" className="text-2xl font-heading">
        <Logo />
      </Link>
      <div className="flex items-center gap-3">
        <LanguageMenu />
        {children}
      </div>
    </header>
  )
}
