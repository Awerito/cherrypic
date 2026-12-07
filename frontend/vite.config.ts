import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // "@/..." imports resolve from src/, matching the tsconfig paths
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    proxy: {
      // the browser only talks to this origin: API calls are forwarded to
      // the backend service of the dev compose
      '/api': 'http://backend:8000',
    },
  },
})
