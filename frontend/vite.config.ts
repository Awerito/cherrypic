import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // the browser only talks to this origin: API calls are forwarded to
      // the backend service of the dev compose
      '/api': 'http://backend:8000',
    },
  },
})
