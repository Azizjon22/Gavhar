import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Yagona .env monorepo ildizida turadi.
const envDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  const webPort = Number(env.WEB_PORT ?? 5180);
  const apiTarget = `http://localhost:${env.API_PORT ?? 4100}`;
  // Telegram Mini App uchun https tunnel manzili (TELEGRAM_WEB_URL) — Vite uni tanishi kerak.
  const tunnelHost = env.TELEGRAM_WEB_URL ? new URL(env.TELEGRAM_WEB_URL).hostname : undefined;
  // Rasm va videolar (MinIO) ham shu port orqali: telefon Docker IP'siga yeta olmaydi.
  // Buning uchun S3_PUBLIC_ENDPOINT shu sayt manzili bo'ladi (masalan http://192.168.0.193:5180).
  // Host o'zgarmay o'tadi — imzolangan havola aynan shu manzil uchun imzolangan.
  const storageProxy = Object.fromEntries(
    [env.S3_BUCKET_ORIGINALS, env.S3_BUCKET_DERIVATIVES]
      .filter((bucket): bucket is string => Boolean(bucket && env.S3_ENDPOINT))
      .map((bucket) => [`/${bucket}/`, { target: env.S3_ENDPOINT, changeOrigin: false }]),
  );

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      // 0.0.0.0: kompyuterdan 127.0.0.1, telefonda esa Wi-Fi IP (masalan
      // 192.168.0.146) orqali ochiladi. Faqat IPv6 bo'lsa Windows rad etadi.
      host: true,
      port: webPort,
      strictPort: true,
      allowedHosts: tunnelHost ? [tunnelHost] : [],
      // Dev'da API bilan bir xil origin: refresh cookie (SameSite=Strict) muammosiz ishlaydi.
      proxy: {
        '/api': { target: apiTarget, changeOrigin: false },
        ...storageProxy,
      },
    },
    preview: {
      host: '127.0.0.1',
      port: webPort,
      strictPort: true,
    },
  };
});
