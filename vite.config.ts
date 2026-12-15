import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import packageJSON from './package.json' with { type: 'json' }

const {version} = packageJSON
const API_URL = "http://39.105.9.204:8082/"

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('monaco-editor')) return 'monaco'
          if (id.includes('/antd/') || id.includes('@ant-design')) return 'antd'
          if (id.includes('echarts')) return 'echarts'
          if (id.includes('react-markdown') || id.includes('react-syntax-highlighter')) return 'markdown'
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) return 'react'
          return 'vendor'
        },
      },
    },
  },
  server: {
    open: false,
    proxy: {
      '/api': {target: API_URL, changeOrigin: true},
      '/steam': {target: API_URL, changeOrigin: true},
      '/hello': {target: API_URL, changeOrigin: true},
    },
  },
})
