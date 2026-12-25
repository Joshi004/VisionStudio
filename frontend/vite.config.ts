import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // When this copy was built, for the help menu's About (UX-009).
  define: {
    __APP_BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
})
