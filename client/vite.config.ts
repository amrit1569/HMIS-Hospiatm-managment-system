import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'query-form-vendor': ['@tanstack/react-query', 'react-hook-form', 'zod', 'axios'],
          'charts-vendor': ['recharts'],
          'radix-vendor': ['radix-ui'],
          'ui-vendor': ['lucide-react', 'sonner'],
        },
      },
    },
  },
});
