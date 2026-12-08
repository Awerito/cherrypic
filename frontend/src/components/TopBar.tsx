import { Link } from 'react-router'

/** The bar over every public page, leading back to the home page. */
export function TopBar() {
  return (
    <header className="border-b-2 border-border bg-secondary-background px-6 py-4">
      <Link to="/" className="text-2xl font-heading">
        cherrypic
      </Link>
    </header>
  )
}
