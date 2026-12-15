/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the project at https://<user>.github.io/card-gambit/.
// Override with BASE_PATH (e.g. BASE_PATH=/ for a custom domain or local preview).
const base = process.env.BASE_PATH ?? '/card-gambit/';

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : base,
  plugins: [react()],
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
}));
