import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { scanRelayPlugin } from './plugins/scanRelay.js'

export default defineConfig({
  plugins: [react(), scanRelayPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
})
