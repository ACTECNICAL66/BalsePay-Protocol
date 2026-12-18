import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative assets work at the domain root and under a GitHub Pages project path.
export default defineConfig({ base: './', plugins: [react()], server: { allowedHosts: true, proxy: { '/api': { target: process.env.BALSEPAY_API_PROXY ?? 'http://127.0.0.1:8787', changeOrigin: true } } } });
