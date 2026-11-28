import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas em arquivos próprios: continuam em cache quando só o app muda. Só entram
        // aqui as usadas na abertura; as dos gráficos ficam no pedaço do resumo, baixado sob
        // demanda. Por isso os nomes são exatos (`react-redux`, por exemplo, não é o React).
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /\.pnpm[\\/](react|react-dom|react-router|scheduler)@/,
              priority: 2,
            },
            {
              name: 'vendor',
              test: /\.pnpm[\\/](zod|@tanstack\+[\w-]+|react-hook-form|@hookform\+resolvers|qrcode\.react)@/,
              priority: 1,
            },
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
    // O teste das cores lê a folha de estilos como ela é escrita.
    css: { include: [/src\/index\.css/] },
  },
});
