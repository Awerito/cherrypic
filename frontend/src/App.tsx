import { BrowserRouter, Route, Routes } from 'react-router'
import { AdminLayout } from '@/components/AdminLayout'
import { Login } from '@/pages/Login'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* every route nested here requires an admin session */}
        <Route path="/" element={<AdminLayout />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
