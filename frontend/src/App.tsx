import { BrowserRouter, Route, Routes } from 'react-router'
import { AdminLayout } from '@/components/AdminLayout'
import { Folder } from '@/pages/Folder'
import { Folders } from '@/pages/Folders'
import { Gallery } from '@/pages/Gallery'
import { Login } from '@/pages/Login'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* public: opened by whoever holds a share link */}
        <Route path="/s/:token" element={<Gallery />} />
        {/* every route nested here requires an admin session */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Folders />} />
          <Route path="folders/:folderId" element={<Folder />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
