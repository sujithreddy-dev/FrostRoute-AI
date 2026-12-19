import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({mode})=>({
  // The static demo never receives dotenv or Vercel VITE_* variables.
  ...(mode==='demo'?{envDir:false,envPrefix:[]}:{}),
  plugins: [react(), tailwindcss()],
  server:{fs:{allow:['.',fileURLToPath(new URL('../shared',import.meta.url))]}},
}))
