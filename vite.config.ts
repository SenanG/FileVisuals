import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Standalone Vite config for renderer-only dev server (browser preview)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
})
