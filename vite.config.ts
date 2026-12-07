import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor-konva', test: /node_modules[\\/](konva|react-konva)[\\/]/ },
            { name: 'vendor-ui', test: /node_modules[\\/](@radix-ui|@dnd-kit|lucide-react)[\\/]/ },
            { name: 'vendor-data', test: /node_modules[\\/](zod|dexie|zustand)[\\/]/ },
          ],
        },
      },
    },
  },
});
