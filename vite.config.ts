import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import packageJSON from './package.json' with { type: 'json' }

const { version } = packageJSON

type RuntimeGlobals = { process?: { cwd?: () => string } }

export default defineConfig(({ mode }) => {
  const runtime = globalThis as RuntimeGlobals
  const cwd = runtime.process?.cwd?.() ?? '.'
  const env = loadEnv(mode, cwd, '')
  const apiProxy = env.VITE_API_PROXY || 'http://localhost:8082'

  return {
    plugins: [react()],
    define: {
      __APP_VERSION__: JSON.stringify(version),
    },
    build: {
      outDir: 'dist',
      manifest: true,
      chunkSizeWarningLimit: 5000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            // Route-loaded feature chunks stay split; only heavy libraries that
            // are shared or explicitly lazy-loaded get stable long-cache names.
            if (id.includes('echarts')) return 'echarts'
            if (
              id.includes('react-markdown') ||
              id.includes('react-syntax-highlighter') ||
              id.includes('remark-') ||
              id.includes('rehype-') ||
              id.includes('micromark') ||
              id.includes('mdast') ||
              id.includes('hast')
            ) {
              return 'markdown'
            }
            if (
              id.includes('/node_modules/react/') ||
              id.includes('/node_modules/react-dom/') ||
              id.includes('/node_modules/scheduler/')
            ) {
              return 'react'
            }
            return
          },
        },
      },
    },
    server: {
      open: false,
      proxy: {
        // Keep the browser's Host (including the dev port) paired with Origin.
        '/api': { target: apiProxy, changeOrigin: false },
        '/steam': { target: apiProxy, changeOrigin: true },
        '/hello': { target: apiProxy, changeOrigin: true },
      },
    },
  }
})
