import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import packageJSON from './package.json' with { type: 'json' }

const {version} = packageJSON
const API_URL = "http://39.105.9.204:8082/"
const cdnPackages = Object.keys(packageJSON.dependencies)

// 应用代码本地打包，第三方运行时依赖由浏览器通过 import map 从 esm.sh 加载。
const isCdnDependency = (id: string) => {
  if (id.startsWith('\0') || id.includes('/src/')) return false
  return cdnPackages.some((name) => id === name || id.startsWith(`${name}/`))
}

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      external: isCdnDependency,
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
