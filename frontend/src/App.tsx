import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from 'react-router'
import { AdminLayout } from '@/components/AdminLayout'
import { Folder } from '@/pages/Folder'
import { FolderLink } from '@/pages/FolderLink'
import { Folders } from '@/pages/Folders'
import { Home } from '@/pages/Home'
import { Login } from '@/pages/Login'
import { Order } from '@/pages/Order'
import { Purchases } from '@/pages/Purchases'
import { Share } from '@/pages/Share'

// a router built this way, and only this way, lets a page hold a navigation
// back until it is confirmed: the page of a link asks before losing its draft
const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      {/* public */}
      <Route path="/" element={<Home />} />
      <Route path="/s/:token" element={<Share />} />
      <Route path="/orders/:token" element={<Order />} />
      <Route path="/login" element={<Login />} />
      {/* every route nested here requires an admin session */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Folders />} />
        <Route path="purchases" element={<Purchases />} />
        <Route path="folders/:folderId" element={<Folder />}>
          {/* the page of a link opens over the folder, which stays drawn */}
          <Route path="links/new" element={<FolderLink />} />
          <Route path="links/:linkId" element={<FolderLink />} />
        </Route>
      </Route>
    </>,
  ),
)

function App() {
  return <RouterProvider router={router} />
}

export default App
