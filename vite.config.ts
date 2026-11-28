import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    // 隧道域名（如 xxx.trycloudflare.com）会被 Vite 的 Host 检查拦下，
    // 报 Blocked request. This host is not allowed. 所以这里放开。
    // 仅开发/演示用，不影响打包产物。
    allowedHosts: true,
    proxy: {
      // 前端只调相对路径 /api/*，由 Vite 转发给本机 Fastify。
      // 这样浏览器永远认为请求是同源的，不需要处理跨域。
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: true,
    port: 4173,
    // 正式上线用 preview 时同样需要反代，否则 /api 404。
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
})
