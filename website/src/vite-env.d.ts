/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API manzili, masalan https://api.gavhar.uz/api/v1. Dev'da — `/api/v1` (Vite proxy). */
  readonly VITE_API_URL?: string;
  /** Xodimlar tizimi — "Xodimlar uchun kirish" havolasi. */
  readonly VITE_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
