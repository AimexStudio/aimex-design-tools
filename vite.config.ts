import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Two builds from one repo:
//   default mode -> dist/app   (the internal platform, tools.aimexstudio.co.za)
//   --mode embed -> dist/embed (the public, frameable viewer, embed.aimexstudio.co.za)
export default defineConfig(({ mode }) => {
  const isEmbed = mode === 'embed';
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
    server: { port: isEmbed ? 5174 : 5173 },
  };
});
