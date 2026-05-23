import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // Re-enabled Hot Module Replacement (HMR) and file watching completely for true local developer execution
      hmr: true,
      watch: {
        ignored: ['**/data/**', '**/bin/**', '**/dist/**']
      },
    },
  };
});