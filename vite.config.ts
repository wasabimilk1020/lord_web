import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    proxy: {
      '/socket.io': { target: 'http://127.0.0.1:5012', changeOrigin: false, ws: true },
    },
  },
})
