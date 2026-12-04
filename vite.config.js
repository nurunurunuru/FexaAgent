import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import devApi from './server/devApi.js'
import loadEnv from './server/loadEnv.js'

loadEnv() // so the /api handlers see ADMIN_USERNAME etc. during `npm run dev`

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), devApi()],
})
