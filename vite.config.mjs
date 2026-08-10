import { defineConfig } from 'vite'

// base 必须是相对路径：打包后 Electron 通过 file:// 加载 index.html，
// 绝对路径 '/assets/...' 会解析到磁盘根目录而 404。
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    chunkSizeWarningLimit: 2000
  },
  server: {
    port: 5173,
    strictPort: true
  }
})
