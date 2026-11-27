import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas em arquivos próprios: continuam em cache quando só o app muda.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](.pnpm[\\/])?(react|scheduler)/, priority: 2 },
            { name: 'vendor', test: /node_modules/, priority: 1 },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    // O link de convite gerado pela API aponta para esta porta (WEB_URL).
    strictPort: true,
    // Web e API no mesmo endereço: o cookie de sessão funciona sem CORS.
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
