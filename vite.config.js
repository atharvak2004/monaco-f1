import { defineConfig } from 'vite'
// Relative paths, so the build works from any folder or host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } })
