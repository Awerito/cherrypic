import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// before the app: its texts are ready by its first drawing
import './i18n'
import App from './App.tsx'
import { startPhotoCache } from '@/lib/photoCache'

// before the first render, so photos due for deletion are never shown
await startPhotoCache()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
