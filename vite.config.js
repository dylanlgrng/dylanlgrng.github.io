import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site runs on Preact through its React compatibility layer: same code,
// same rendering, about half the JavaScript to download and run (lighter for
// visitors and their devices). React itself stays installed for tooling only.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react': 'preact/compat',
      'react-dom/test-utils': 'preact/test-utils',
      'react-dom/client': 'preact/compat/client',
      'react-dom': 'preact/compat',
      'react/jsx-runtime': 'preact/jsx-runtime',
      'react/jsx-dev-runtime': 'preact/jsx-dev-runtime'
    }
  }
})
