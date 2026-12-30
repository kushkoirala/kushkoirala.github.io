import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { sourceBrowser } from './scripts/source-browser.js'
import { SOURCE_REPO } from './src/gnc/sourceConfig.js'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

function academicRewrite() {
  const rewrite = (req, res, next) => {
    const url = req.url || ''
    const path = url.split('?')[0]
    const query = url.includes('?') ? url.slice(url.indexOf('?')) : ''
    if (path === '/academic' || path === '/academic.html' || path.indexOf('/academic/') === 0) {
      const rest = path.replace(/^\/academic(\.html)?/, '')
      res.statusCode = 302
      res.setHeader('Location', '/projects' + (rest && rest !== '/' ? rest : '/') + query)
      res.end()
      return
    }
    if (path === '/projects' || path === '/projects/' || (path.startsWith('/projects/') && !/\.[a-z0-9]+$/i.test(path))) {
      req.url = '/academic.html' + query
    }
    next()
  }
  return {
    name: 'academic-rewrite',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

function gncSource() {
  return {
    name: 'gnc-source',
    configureServer(server) {
      if (SOURCE_REPO) return
      server.middlewares.use(sourceBrowser({
        repo: { dir: resolve(rootDir, process.env.GNC_SOURCE_DIR || '../gnc-demonstrator'), name: 'gnc-demonstrator' },
        site: { dir: resolve(rootDir), name: 'site', only: ['src/gnc/', 'scripts/'] },
      }))
    },
    buildStart() {
      if (!SOURCE_REPO && this.environment?.config.command === 'build') this.warn('SOURCE_REPO is empty in src/gnc/sourceConfig.js: GNC source links are hidden.')
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), gncSource(), academicRewrite()],
  // Use root base path for development and production
  // If using kushkoirala.github.io, use '/'
  // If using a subdirectory repo like kush-resume, use '/kush-resume/'
  base: mode === 'production' ? '/' : '/',
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        academic: resolve(rootDir, 'academic.html'),
      },
    },
  },
  server: {
    host: true, // Expose to network
    fs: {
      // Allow serving files from node_modules for WASM
      allow: ['..']
    }
  },
  optimizeDeps: {
    exclude: ['occt-import-js']
  }
}))
