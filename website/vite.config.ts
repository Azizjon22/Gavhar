import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Yagona .env monorepo ildizida turadi.
const envDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  const apiTarget = `http://localhost:${env.API_PORT ?? 4100}`;
  const port = Number(env.SITE_PORT ?? 5190);
  // Dev'da rasmlar (MinIO) ham shu port orqali — admin panel bilan bir xil yo'l.
  const storageProxy = Object.fromEntries(
    [env.S3_BUCKET_ORIGINALS, env.S3_BUCKET_DERIVATIVES]
      .filter((bucket): bucket is string => Boolean(bucket && env.S3_ENDPOINT))
      .map((bucket) => [`/${bucket}/`, { target: env.S3_ENDPOINT, changeOrigin: false }]),
  );

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      host: true,
      port,
      strictPort: true,
      proxy: { '/api': { target: apiTarget, changeOrigin: false }, ...storageProxy },
    },
    preview: { host: '127.0.0.1', port, strictPort: true },
    build: { target: 'es2022', cssMinify: true, chunkSizeWarningLimit: 700 },
  };
});
