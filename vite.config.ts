// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// ⚠️ replace YOUR_GH_USERNAME and REPO_NAME
export default defineConfig({
  plugins: [react()],
  base: '/emojion/', // GitHub Pages project site needs this
})
