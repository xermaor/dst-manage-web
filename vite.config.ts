import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import packageJSON from './package.json' with { type: 'json' }

const {version} = packageJSON

const API_URL = "http://101.33.237.28:8083/"

// https://vite.dev/config/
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
    open: false, // 项目启动时自动打开浏览器
    proxy: {
      '/api': {
        target: API_URL,
        changeOrigin: true,
      },
      '/steam': {
        target: API_URL,
        changeOrigin: true,
      },
      '/hello': {
        target: API_URL,
        changeOrigin: true,
      },
    },
  },
})
