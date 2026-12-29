import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

function academicRewrite() {
  const rewrite = (req, _res, next) => {
    const url = req.url || ''
    const path = url.split('?')[0]
    if (path === '/academic' || path === '/academic/' || (path.startsWith('/academic/') && !/\.[a-z0-9]+$/i.test(path))) {
      const query = url.includes('?') ? url.slice(url.indexOf('?')) : ''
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

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), academicRewrite()],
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
