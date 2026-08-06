import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            const rel = id.split('node_modules')[1].replace(/^[\\/]/, '');
            const pkg = rel.startsWith('@') ? rel.split(/[\\/]/).slice(0, 2).join('/') : rel.split(/[\\/]/)[0];
            if (['react', 'react-dom', 'scheduler', 'react-is', 'object-assign'].includes(pkg)) return 'vendor-react';
            if (['recharts', 'victory-vendor'].includes(pkg) || pkg.startsWith('d3-')) return 'vendor-recharts';
            if (pkg === 'echarts' || pkg.startsWith('echarts/')) return 'vendor-echarts';
            if (pkg === 'three' || pkg.startsWith('@react-three')) return 'vendor-three';
            if (pkg === 'katex' || pkg.startsWith('react-katex')) return 'vendor-katex';
            return 'vendor';
          },
        },
      },
    },
  };
});
