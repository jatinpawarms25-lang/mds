import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative base so the built app also loads from a Capacitor
  // local origin (capacitor://localhost / https://localhost) as well as the web.
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor_react: ['react', 'react-dom'],
          vendor_supabase: ['@supabase/supabase-js'],
          vendor_idb: ['idb']
        }
      }
    }
  }
});
