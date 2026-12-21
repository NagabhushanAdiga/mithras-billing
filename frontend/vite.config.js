import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { scanRelayPlugin } from './plugins/scanRelay.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), scanRelayPlugin()],
    server: {
      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET || 'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
  }
})
