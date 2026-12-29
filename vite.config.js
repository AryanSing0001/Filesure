import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base ensures assets and ./data/filings.json work on GitHub Pages subpaths, Vercel, and Netlify.
export default defineConfig({
  base: './',
  plugins: [react()],
})
