import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Two builds from one repo:
//   default mode -> dist/app   (the internal platform, tools.aimexstudio.co.za)
//   BUILD_TARGET=embed -> dist/embed (the public, frameable viewer, embed.aimexstudio.co.za)
// The target is a flag, not a Vite mode, so both builds read the same .env / .env.production.
export default defineConfig(({ mode }) => {
  const isEmbed = process.env.BUILD_TARGET === 'embed' || mode === 'embed';
  return {
    root: isEmbed ? 'embed' : '.',
    envDir: fileURLToPath(new URL('.', import.meta.url)),
    publicDir: isEmbed ? 'public' : 'public',
    plugins: isEmbed ? [] : [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      outDir: fileURLToPath(new URL(isEmbed ? './dist/embed' : './dist/app', import.meta.url)),
      emptyOutDir: true,
      sourcemap: false,
      // Firebase (auth + firestore + storage) is ~590 kB on its own; it is cached separately from app code.
      chunkSizeWarningLimit: 700,
      target: 'es2022',
      rolldownOptions: isEmbed
        ? undefined
        : {
            output: {
              codeSplitting: {
                groups: [
                  { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)/ },
                  {
                    name: 'react',
                    test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
                  },
                ],
              },
            },
          },
    },
    // Pre-bundle every dependency up front, so the first page load after install doesn't hit
    // Vite's "504 Outdated Optimize Dep" re-optimisation.
    optimizeDeps: {
      include: isEmbed
        ? ['page-flip/dist/js/page-flip.module.js']
        : [
            'react',
            'react-dom/client',
            'react-router-dom',
            'firebase/app',
            'firebase/auth',
            'firebase/firestore',
            'firebase/storage',
            'pdfjs-dist',
          ],
    },
    server: { port: isEmbed ? 5174 : 5173 },
  };
});
