import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Tunnel HTTPS ngrok (tests FedaPay : widget, retour client, webhooks) : Vite refuse sinon les hôtes inconnus
    allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.ngrok.io'],
    proxy: {
      // En dev, l'API Spring Boot tourne sur :8080 (surchargeable : VITE_API_PROXY=http://localhost:8081)
      '/api': process.env.VITE_API_PROXY ?? 'http://localhost:8080',
    },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
})
