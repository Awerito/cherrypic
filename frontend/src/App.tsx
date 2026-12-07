import { BrowserRouter, Route, Routes } from 'react-router'
import { AdminLayout } from '@/components/AdminLayout'
import { Folder } from '@/pages/Folder'
import { Folders } from '@/pages/Folders'
import { Home } from '@/pages/Home'
import { Login } from '@/pages/Login'
import { Share } from '@/pages/Share'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* public */}
        <Route path="/" element={<Home />} />
        <Route path="/s/:token" element={<Share />} />
        <Route path="/login" element={<Login />} />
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
