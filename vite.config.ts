import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Aynı ağdaki cihazlardan (telefon, tablet) erişim için yerel ağa açılır
  server: { host: true },
  preview: { host: true },
})
