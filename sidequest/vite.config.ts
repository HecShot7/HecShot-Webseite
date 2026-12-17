import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

/** Generates the service worker with the list of built assets (app-shell precache). */
function serviceWorker(): Plugin {
  return {
    name: 'sidequest-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(
        (f) =>
          !f.endsWith('.map') && !f.endsWith('.woff') && !/(cyrillic|greek|vietnamese)/.test(f) &&
          // clothes, hair and skin textures load when a character wears them (then cached at runtime)
          !f.endsWith('.webp') && !(f.endsWith('.bin') && !f.includes('/human-')),
      )
      const version = Date.now().toString(36)
      const tpl = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: tpl.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(['./', ...assets])),
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), serviceWorker()],
  build: { chunkSizeWarningLimit: 1500 },
})
