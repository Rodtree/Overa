import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Rutas relativas: la app funciona igual en GitHub Pages (/repo/) o en la raíz.
  base: './',
  test: {
    include: ['src/**/*.test.ts'],
  },
})
