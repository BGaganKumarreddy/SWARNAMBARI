import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

function excludeDevPublicAssets(): Plugin {
  return {
    name: 'exclude-dev-public-assets',
    apply: 'build',
    closeBundle() {
      rmSync(resolve(import.meta.dirname, 'dist/dev'), {
        recursive: true,
        force: true,
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), excludeDevPublicAssets()],
})
