import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useNavigate } from 'react-router'
import { hasSession, logout } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { UploadsProvider } from '@/components/UploadsProvider'

/** Frame of every admin page: renders it only for a logged-in admin. */
export function AdminLayout() {
  // null while the session check is still in flight
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    hasSession().then(setAllowed)
  }, [])

  if (allowed === null) return null
  if (!allowed) return <Navigate to="/login" replace />

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b-2 border-border bg-secondary-background px-6 py-4">
        <Link to="/admin" className="text-2xl font-heading">
          cherrypic
        </Link>
        <Button variant="neutral" onClick={handleLogout}>
          Log out
        </Button>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        {/* above the pages, so uploads go on while moving between them */}
        <UploadsProvider>
          <Outlet />
        </UploadsProvider>
      </main>
    </div>
  )
}
