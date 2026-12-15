import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative assets work at the domain root and under a GitHub Pages project path.
export default defineConfig({ base: './', plugins: [react()], server: { allowedHosts: true } });
