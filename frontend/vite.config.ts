import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path' // 👈 Cambiado para evitar conflictos

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Ahora usamos resolve directamente
      '@': resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'https://api-test.apralize.com/d/ky4t9qabc7ve2n',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})


// import { defineConfig } from 'vite'
// import react from '@vitejs/plugin-react'

// export default defineConfig({
//   plugins: [react()],
//   server: {
//     port: 5173,
//     proxy: {
//       '/api': {
//         target: 'http://localhost:8000',
//         changeOrigin: true,
//       },
//     },
//   },
// })
