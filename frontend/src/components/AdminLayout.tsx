import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useNavigate } from 'react-router'
import { hasSession, logout } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { UploadsProvider } from '@/components/UploadsProvider'
import { clearPhotoCache } from '@/lib/photoCache'

/**
 * What the admin pages receive from their frame through useOutletContext:
 * a setter for the name shown after "cherrypic /" in the header.
 */
export type SetHeaderTitle = (title: string | null) => void

/** Frame of every admin page: renders it only for a logged-in admin. */
export function AdminLayout() {
  // null while the session check is still in flight
  const [allowed, setAllowed] = useState<boolean | null>(null)
  // name of what the current page shows, set by the page itself
  const [title, setTitle] = useState<string | null>(null)
  const navigate = useNavigate()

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
          <Link to="/admin">cherrypic</Link>
          {title && (
            <>
              <span aria-hidden="true">/</span>
              <span className="truncate">{title}</span>
            </>
          )}
        </p>
        <Button variant="neutral" onClick={handleLogout}>
          Log out
        </Button>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        {/* above the pages, so uploads go on while moving between them */}
        <UploadsProvider>
          <Outlet context={setTitle satisfies SetHeaderTitle} />
        </UploadsProvider>
      </main>
    </div>
  )
}
