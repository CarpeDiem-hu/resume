import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 使用相对路径，打包产物可直接部署在 GitHub Pages 的仓库子路径下
export default defineConfig({
  base: './',
  plugins: [react()],
})
