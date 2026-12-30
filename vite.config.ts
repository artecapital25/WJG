import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom']
  },
  optimizeDeps: {
    include: ['react', 'react-dom']
  },
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            const normSrc = id.replace(/\\/g, '/');
            if (
              normSrc.includes('/src/features/messagingTemplates/data/') ||
              normSrc.includes('/src/data/')
            ) {
              return 'app-static-data';
            }
            if (
              normSrc.includes('/src/services/cloudSync/') ||
              normSrc.includes('/src/services/cloudSyncService') ||
              normSrc.includes('/src/services/storageService')
            ) {
              return 'app-data-sync';
            }
            if (normSrc.includes('/src/components/ui/')) {
              return 'app-ui-kit';
            }
            return undefined;
          }
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/node_modules/qrcode/')) return 'vendor-qrcode';
          if (normalized.includes('/node_modules/three/')) return 'vendor-three';
          if (normalized.includes('/node_modules/@supabase/')) return 'vendor-supabase';
          if (normalized.includes('/node_modules/html2canvas/')) return 'vendor-html2canvas';
          if (
            normalized.includes('/node_modules/jspdf/') ||
            normalized.includes('/node_modules/jspdf-autotable/') ||
            normalized.includes('/node_modules/dompurify/')
          ) {
            return 'vendor-jspdf';
          }
          if (normalized.includes('/node_modules/lucide-react/')) return 'vendor-lucide';
          if (normalized.includes('/node_modules/canvas-confetti/')) return 'vendor-confetti';
          if (
            normalized.includes('/node_modules/recharts/') ||
            normalized.includes('/node_modules/d3-') ||
            normalized.includes('/node_modules/victory-vendor/') ||
            normalized.includes('/node_modules/decimal.js-light/') ||
            normalized.includes('/node_modules/react-redux/') ||
            normalized.includes('/node_modules/@reduxjs/') ||
            normalized.includes('/node_modules/redux/') ||
            normalized.includes('/node_modules/immer/') ||
            normalized.includes('/node_modules/reselect/') ||
            normalized.includes('/node_modules/use-sync-external-store/') ||
            normalized.includes('/node_modules/es-toolkit/') ||
            normalized.includes('/node_modules/react-is/')
          ) {
            return 'vendor-charts';
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          return undefined;
        }
      }
    }
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api/wa': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/wa/, '')
      }
    }
  }
});
