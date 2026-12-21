import { ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { hasSession, logout } from '@/api/auth'
import { LanguageMenu } from '@/components/LanguageMenu'
import { Logo } from '@/components/Logo'
import { Menu, MenuItem } from '@/components/Menu'
import { PricesDialog } from '@/components/PricesDialog'
import { buttonVariants } from '@/components/ui/button'
import { UploadsProvider } from '@/components/UploadsProvider'
import { clearPhotoCache } from '@/lib/photoCache'

/**
 * What the admin pages receive from their frame through useOutletContext:
 * the spot of the header right after "cherrypic", to render into with a
 * portal. Null until the header is on screen.
 */
export type HeaderSlot = HTMLElement | null

/** Frame of every admin page: renders it only for a logged-in admin. */
export function AdminLayout() {
  const { t } = useTranslation()
  // null while the session check is still in flight
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [headerSlot, setHeaderSlot] = useState<HeaderSlot>(null)
  // the prices are open over the page
  const [pricing, setPricing] = useState(false)
  const navigate = useNavigate()
  const onPurchases = useLocation().pathname.startsWith('/admin/purchases')

  useEffect(() => {
    hasSession().then(setAllowed)
  }, [])

  if (allowed === null) return null
  if (!allowed) return <Navigate to="/login" replace />

  async function handleLogout() {
    await logout()
    // leaves no photo behind on a computer that is not the admin's
    await clearPhotoCache()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between gap-4 border-b-2 border-border bg-secondary-background px-6 py-4">
        <p className="flex min-w-0 items-baseline gap-2 text-2xl font-heading">
          <Link to="/admin">
            <Logo />
          </Link>
          <span
            ref={setHeaderSlot}
            className="flex min-w-0 items-baseline gap-2"
          />
        </p>
        {/* everything that leads somewhere, together on the right */}
        <div className="flex items-center gap-3">
          {/* the two screens of the admin: a folder or a link of it is part
              of the folders */}
          <Link
            to="/admin"
            className={buttonVariants({
              variant: onPurchases ? 'neutral' : 'default',
            })}
          >
            {t('admin.bar.folders')}
          </Link>
          <Link
            to="/admin/purchases"
            className={buttonVariants({
              variant: onPurchases ? 'default' : 'neutral',
            })}
          >
            {t('admin.bar.purchases')}
          </Link>
          {/* looked at often: how the storefront shows what was just done */}
          <a
            href="/"
            target="_blank"
            className={buttonVariants({ variant: 'neutral' })}
          >
            {t('admin.bar.home')}
            <ExternalLink />
          </a>
          <LanguageMenu />
          {/* what is seldom needed, out of the way */}
          <Menu>
            <MenuItem onClick={() => setPricing(true)}>
              {t('admin.bar.prices')}
            </MenuItem>
            <MenuItem onClick={handleLogout} className="hover:bg-chart-2">
              {t('admin.bar.logout')}
            </MenuItem>
          </Menu>
        </div>
      </header>
      {pricing && <PricesDialog onClose={() => setPricing(false)} />}
      {/* three quarters of the window on a wide screen, all of it on a narrow one */}
      <main className="mx-auto p-6 lg:w-3/4">
        {/* above the pages, so uploads go on while moving between them */}
        <UploadsProvider>
          <Outlet context={headerSlot satisfies HeaderSlot} />
        </UploadsProvider>
      </main>
    </div>
  )
}
