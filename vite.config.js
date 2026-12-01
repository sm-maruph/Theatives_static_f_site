import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: '/admin/',
  build: {
    manifest: true,
    rollupOptions: {
      input: fileURLToPath(new URL('./app.jsx', import.meta.url)),
    },
  },
})
