# Gavhar

"Gavhar" to'yxonasi va "Gavhar Studio" uchun ichki boshqaruv tizimi: bronlar, moliya, menyu, ombor, foto/video studio, xodimlar.

## Ikhtiyor uchun: serverga qo'yish

Bu bo'lim Gavhar'ni serverga qo'yadigan odam uchun. Unda nima yangi qo'shilgani va serverda nima qilish kerakligi yozilgan.

Oxirgi o'zgarishlar ikki commit'da (`main`):

- `f9a6187` mijozlar sayti (gavhar.uz) va uni admin paneldan boshqarish;
- `a129e77` saytdagi xarita (to'yxona joylashuvi) va admin'da joyni xaritadan tanlash.

---

### 1. Nima qo'shildi

#### Yangi qism: mijozlar sayti (`website/`)

Monorepo'da endi uchinchi ilova bor. To'yxonaning ochiq sayti, login so'ramaydi.

| Ilova                      | Papka       | Dev porti | Prod manzili (taklif)      |
| -------------------------- | ----------- | --------- | -------------------------- |
| Backend (API)              | `backend/`  | 4100      | ichki, nginx orqali `/api` |
| Admin panel                | `frontend/` | 5180      | `https://app.gavhar.uz`    |
| **Mijozlar sayti (yangi)** | `website/`  | 5190      | `https://gavhar.uz`        |

Saytda bor bo'limlar:

- zallar, menyu paketlari;
- bo'sh/band sanalar kalendari: faqat sana ko'rinadi, mijoz ma'lumoti chiqmaydi;
- galereya, fikrlar, savol-javob;
- bron formasi: so'rov admin panelga tushadi;
- aloqa va xarita.

Ko'rinish faslga qarab o'zi o'zgaradi (Toshkent vaqti bilan). Sayt statik: build qilinadi va nginx `website/dist`ni beradi. Ma'lumotni backend API'dan oladi.

#### Backend

- **Yangi modul** `backend/src/modules/website`. Endpoint'lar:
  - ochiq, login kerak emas:
    - `GET /api/v1/public/site`: daqiqasiga 120 ta so'rov;
    - `POST /api/v1/public/leads`: bron so'rovi, 10 daqiqada 5 ta;
  - admin uchun: `/api/v1/website/...` (sayt matnlari, rasmlar, so'rovlar).
- **Yangi migratsiya:** `backend/prisma/migrations/20261204100000_website`.
- **Yangi env o'zgaruvchisi `SITE_URLS`:** CORS shu manzillarga ham ochiladi.
- Sayt matnlari `settings` jadvalida, `website` kaliti ostida saqlanadi. Xaritadagi nuqta (`contact.location`) ham shu yerda.

#### Admin panel

- Yangi **"Veb-sayt"** bo'limi. Unda boshqariladi:
  - bo'limlarni yoqish/o'chirish;
  - matnlar, xizmatlar va ikonkalar;
  - fikrlar, savol-javob;
  - bosh ekran rasmlari;
  - saytdan kelgan so'rovlar;
  - aloqa.
- **"Xaritadagi joy"**: to'yxona joyini xaritaga bosib belgilash. Saytdagi pin shu nuqtaga tushadi.

#### Yangi kutubxona

Xarita uchun `leaflet` qo'shildi: `website` va `frontend`da. Xarita OpenStreetMap'dan keladi. API kaliti kerak emas, Yandex yoki Google'ga bog'liq emas.

---

### 2. Serverda nima qilish kerak

Tartib bilan bajaring.

#### 2.1. Kodni yangilash va bog'liqliklar

```bash
git pull origin main
pnpm install --frozen-lockfile   # yangi: leaflet, @types/leaflet
```

#### 2.2. `.env`ga qo'shiladigan qatorlar

`.env` ildiz papkada turadi, uchala ilova ham shu fayldan o'qiydi.

```dotenv
# Backend CORS: sayt manzillari, vergul bilan. Bu bo'lmasa sayt API'ga ulana olmaydi.
SITE_URLS=https://gavhar.uz,https://www.gavhar.uz

# Sayt pastidagi "Xodimlar uchun kirish" havolasi: admin panel manzili.
VITE_APP_URL=https://app.gavhar.uz

# Admin paneldagi "Saytni ochish" tugmasi: sayt manzili.
VITE_SITE_URL=https://gavhar.uz
```

`VITE_*` qiymatlari **build vaqtida** kodga yoziladi. Ularni o'zgartirsangiz, `website` va `frontend`ni qayta build qilish kerak.

`VITE_API_URL=/api/v1` o'zgarmaydi. Sayt API'ni o'z domeni orqali chaqiradi (`https://gavhar.uz/api/v1/...`), shuning uchun nginx `/api`ni backend'ga uzatishi kerak (2.5-band).

#### 2.3. Migratsiya

```bash
pnpm db:deploy     # qo'llanmagan barcha migratsiyalar, jumladan 20261204100000_website
```

Bu yangi jadvallar qo'shadi, eski ma'lumotga tegmaydi. Baribir oldin bazaning zaxira nusxasini oling (`pg_dump`).

#### 2.4. Build

```bash
pnpm build
```

Bu uchalasini build qiladi:

| Ilova   | Natija          |
| ------- | --------------- |
| backend | `backend/dist`  |
| admin   | `frontend/dist` |
| sayt    | `website/dist`  |

Faqat saytni build qilish: `pnpm --filter @gavhar/website build`.

Keyin backend'ni qayta ishga tushiring (pm2 / systemd: qaysi biri ishlatilayotgan bo'lsa).

#### 2.5. nginx: yangi domen `gavhar.uz`

Namuna. Yo'llar va sertifikatni o'zingizdagiga moslang:

```nginx
server {
    listen 443 ssl http2;
    server_name gavhar.uz www.gavhar.uz;
    # ssl_certificate ... (certbot)

    root /srv/gavhar/website/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Vite fayllari nomida hash bor: uzoq kesh xavfsiz.
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Sayt API'ni shu domen orqali chaqiradi.
    location /api/ {
        proxy_pass http://127.0.0.1:4100;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        client_max_body_size 1m;
    }
}

server {
    listen 80;
    server_name gavhar.uz www.gavhar.uz;
    return 301 https://$host$request_uri;
}
```

Backend `trust proxy` yoqilgan. Shuning uchun `X-Forwarded-For` uzatilishi shart: so'rovlar limiti (rate limit) mijozning haqiqiy IP'si bo'yicha ishlaydi.

Rasmlar oldingidek MinIO/S3'dan `S3_PUBLIC_ENDPOINT` orqali keladi. Bu qism o'zgarmadi.

#### 2.6. Tekshirish

```bash
curl -s https://gavhar.uz/api/v1/public/site | head -c 300    # JSON qaytishi kerak
```

Keyin quyidagilarni tekshiring:

- [ ] `https://gavhar.uz` ochiladi. Zallar, paketlar va kalendar chiqadi.
- [ ] Brauzer konsolida CORS xatosi yo'q. Bo'lsa, `SITE_URLS`ni tekshiring.
- [ ] Bron formasidan sinov so'rovi yuboring. U admin → Veb-sayt → So'rovlar bo'limida ko'rinishi kerak.
- [ ] Admin → Veb-sayt → Aloqa → "Xaritadagi joy"da xarita ochiladi.
- [ ] Sayt pastidagi "Xodimlar uchun kirish" admin panelga olib boradi.

---

### 3. Serverga qo'ygandan keyin (admin paneldan, bir marta)

Bular bazada saqlanadi, git orqali o'tmaydi. Prod bazasida qaytadan kiritiladi:

1. **Veb-sayt → Aloqa → "Xaritadagi joy":** to'yxona joyiga bosib pin qo'ying. Manzil matnini yozing.
2. **Zallar:** zal nomi ("Gavhar"), sig'imi, tavsifi va rasmlari.
3. **Menyu paketlari:** haqiqiy taom rasmlari. Lokal bazadagi rasmlar sinov uchun edi.
4. **Veb-sayt:** keraksiz bo'limlarni o'chiring, matnlarni tekshiring.

---

### 4. Bilib qo'yish kerak

- **OpenStreetMap:** xarita plitkalari `tile.openstreetmap.org`dan keladi, admin'dagi manzil qidiruvi `nominatim.openstreetmap.org`dan. Kichik saytga bepul va yetarli. Agar sayt juda ko'p trafik olsa, pullik plitka xizmatiga o'tish kerak bo'ladi. Buning uchun kodda bitta URL almashtiriladi.
- **`DEV_LOGIN_ENABLED`** prod'da `false` bo'lishi shart. `COOKIE_SECURE=true` (https uchun).
- Savollar bo'lsa, Aziz bilan bog'laning.

---

## Talablar

| Vosita         | Versiya |
| -------------- | ------- |
| Node.js        | 20+     |
| pnpm           | 12+     |
| Docker Compose | v2+     |
| ffmpeg         | 6+      |

## Ishga tushirish

```bash
pnpm install        # barcha bog'liqliklar
pnpm setup:env      # .env yaratadi, sirlarni tasodifiy generatsiya qiladi
pnpm infra:up       # PostgreSQL, Redis, MinIO (bucketlar avtomatik yaratiladi)
pnpm db:deploy      # migratsiyalarni qo'llash
pnpm db:seed        # ruxsatlar, tizim rollari, birinchi SUPER_ADMIN
pnpm dev            # backend + frontend
```

Birinchi SUPER_ADMIN'ning email va paroli `.env` dagi `SEED_SUPER_ADMIN_*` qiymatlaridan olinadi. Birinchi kirishda parolni almashtirish majburiy.

| Xizmat        | Manzil                         |
| ------------- | ------------------------------ |
| Frontend      | http://localhost:5180          |
| API           | http://localhost:4100/api/v1   |
| Swagger       | http://localhost:4100/api/docs |
| MinIO konsoli | http://localhost:9011          |
| PostgreSQL    | `localhost:5440`               |
| Redis         | `localhost:6380`               |

Portlar standartdan farq qiladi — boshqa loyihalar bilan to'qnashmasligi uchun. Hammasi `.env` orqali o'zgartiriladi.

## Buyruqlar

| Buyruq            | Vazifasi                                     |
| ----------------- | -------------------------------------------- |
| `pnpm dev`        | Backend va frontend'ni kuzatuv rejimida      |
| `pnpm build`      | Production build                             |
| `pnpm lint`       | ESLint                                       |
| `pnpm typecheck`  | TypeScript tekshiruvi                        |
| `pnpm test`       | Unit testlar (backend Jest, frontend Vitest) |
| `pnpm format`     | Prettier                                     |
| `pnpm infra:up`   | Docker xizmatlarini ko'tarish                |
| `pnpm infra:down` | Docker xizmatlarini to'xtatish               |

Ma'lumotlar bazasi: `pnpm db:migrate` (yangi migratsiya), `pnpm db:deploy`, `pnpm db:seed`, `pnpm db:studio`.

Parolni tiklash: SUPER_ADMIN har qanday xodimga «Foydalanuvchilar» bo'limidan yangi vaqtinchalik parol beradi. Yagona SUPER_ADMIN'ning o'zi parolini unutsa, serverda `pnpm user:reset-password <email>` ishlatiladi. Buyruq vaqtinchalik parolni bir marta ko'rsatadi, eski sessiyalarni yopadi, blokni olib tashlaydi va audit jurnaliga yozadi.

E2E testlar: `pnpm test:e2e`. Ular haqiqiy PostgreSQL va Redis'da, lekin alohida bazada (`gavhar_test`, Redis DB 1) ishlaydi — dev ma'lumotlariga tegmaydi.

### Docker tarmog'i ishlamasa

Ba'zi Linux mashinalarda Docker'ning port-forward'i (`localhost:5440` kabi) javob bermaydi. Bunday holda:

- Konteynerlar qat'iy manzilga ega: PostgreSQL `172.30.40.10:5432`, Redis `172.30.40.11:6379`, MinIO `172.30.40.12:9000`. `.env` dagi `DATABASE_URL`, `REDIS_URL`, `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT` ni shu manzillarga o'zgartiring.
- Redis image'i tortilmasa, `pnpm redis:local` hostdagi `redis-server` ni Gavhar porti va paroli bilan alohida ishga tushiradi.

## Muhit o'zgaruvchilari

Yagona `.env` monorepo ildizida turadi; backend, frontend (Vite) va docker-compose shuni o'qiydi. Backend ishga tushishda barcha qiymatlarni Zod bilan tekshiradi — noto'g'ri yoki yetishmayotgan qiymat bo'lsa, sababini ko'rsatib to'xtaydi (qiymatning o'zi logga chiqmaydi).

| O'zgaruvchi                                 | Tavsif                                                    |
| ------------------------------------------- | --------------------------------------------------------- |
| `NODE_ENV`                                  | `development` / `test` / `production`                     |
| `TZ`                                        | Vaqt zonasi, standart `Asia/Tashkent`                     |
| `LOG_LEVEL`                                 | Pino log darajasi                                         |
| `API_PORT`, `WEB_PORT`                      | Backend va frontend portlari                              |
| `APP_URL`                                   | Frontend manzili. CORS faqat shu origin'ga ruxsat beradi  |
| `SWAGGER_ENABLED`                           | `/api/docs` ni yoqish                                     |
| `VITE_API_URL`                              | Frontend uchun API manzili (`/api/v1` yoki to'liq URL)    |
| `POSTGRES_*`, `DATABASE_URL`                | PostgreSQL                                                |
| `REDIS_PASSWORD`, `REDIS_PORT`, `REDIS_URL` | Redis                                                     |
| `JWT_ACCESS_SECRET`                         | Access token siri, kamida 32 belgi                        |
| `JWT_ACCESS_TTL_MINUTES`                    | Access token muddati, standart 15                         |
| `REFRESH_TOKEN_TTL_DAYS`                    | Refresh token muddati, standart 7                         |
| `PASSWORD_PEPPER`                           | Parol hash'iga qo'shiladigan server siri, kamida 32 belgi |
| `COOKIE_SECURE`                             | Cookie faqat HTTPS orqali                                 |
| `DEV_LOGIN_ENABLED`                         | Parolsiz tezkor kirish (faqat ishlab chiqish)             |
| `TELEGRAM_BOT_TOKEN`                        | Telegram bot tokeni; bo'sh bo'lsa bot o'chiq              |
| `TELEGRAM_WEB_URL`                          | Bot tugmalari ochadigan sayt (bo'sh — `APP_URL`)          |
| `TELEGRAM_REMINDER_TIMES`                   | Kunlik eslatmalar vaqti, standart `09:00,20:00`           |
| `S3_*`, `MINIO_*`                           | MinIO / S3 ulanishi va bucket nomlari                     |
| `SEED_SUPER_ADMIN_*`                        | Birinchi SUPER_ADMIN hisobi                               |

Production'da qo'shimcha talablar tekshiriladi: `COOKIE_SECURE=true`, `APP_URL` https bo'lishi, pepper va JWT siri bir xil bo'lmasligi.

> `PASSWORD_PEPPER` yo'qolsa yoki o'zgarsa, barcha parollar yaroqsiz bo'ladi. Ularni xavfsiz joyda zaxiralang.

## Arxitektura

```
Brauzer (React SPA)
   │  REST /api/v1
   ├──────────────► NestJS API ──► PostgreSQL 16 (Prisma)
   │                    ├────────► Redis (rate-limit, cache, BullMQ)
   │                    └────────► MinIO (presigned URL)
   │  S3 multipart (to'g'ridan-to'g'ri)
   └──────────────────────────────► MinIO ◄── Worker (sharp, ffmpeg)
```

```
gavhar/
├── backend/                 NestJS + TypeScript
│   ├── src/
│   │   ├── config/          env validatsiya, tiplangan konfiguratsiya
│   │   ├── common/          dekorator, guard, filter, interceptor, DTO
│   │   ├── infrastructure/  prisma, redis, storage, queue
│   │   └── modules/         biznes modullar
│   └── test/                e2e testlar
├── frontend/                React + Vite + TailwindCSS
│   └── src/
│       ├── app/             provider, router (guard'lar), global uslublar
│       ├── components/      ui, layout, shared
│       ├── features/        har bir modul: api, components, pages, schemas, types
│       ├── hooks/           umumiy hook'lar
│       ├── i18n/            uz.json, ru.json
│       ├── lib/             env, API klient, sessiya, formatlash
│       └── stores/          Zustand: auth, tema, til, UI
├── scripts/                 yordamchi skriptlar
└── docker-compose.yml       PostgreSQL, Redis, MinIO
```

### API javob formati

Muvaffaqiyatli:

```json
{ "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 45, "totalPages": 3 } }
```

Xato:

```json
{
  "success": false,
  "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] },
  "requestId": "…",
  "path": "/api/v1/…",
  "timestamp": "…"
}
```

Har bir javobda `X-Request-Id` sarlavhasi bor — loglardan so'rovni topish uchun.

## Frontend

| Mavzu         | Qayerda va qanday                                                                                                                                                            |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dizayn tizimi | Ranglar, shriftlar va soyalar `src/app/styles/globals.css` dagi tokenlarda (zumrad `#0F4C3A`, oltin `#C9A24B`, fil suyagi `#FAF7F0`). Komponentlarda hex yozilmaydi          |
| Mavzu         | Yorug‘ / tungi / tizim bo‘yicha. `public/theme-init.js` sahifa chizilishidan oldin qo‘yadi — chaqnash bo‘lmaydi                                                              |
| Komponentlar  | `components/ui` — shadcn uslubidagi Radix asosli komponentlar; `components/shared` — DataTable, PageHeader, ConfirmDialog, EmptyState                                        |
| Sessiya       | Access token faqat xotirada. Ilova ochilganda cookie'dagi refresh token bilan tiklanadi; 401 da bir marta yangilab qayta uriniladi (`lib/auth-session.ts`, `lib/api-client`) |
| Ko‘p tab      | Refresh so‘rovlari Web Locks orqali navbatga qo‘yiladi (aks holda rotation tokenni "o‘g‘irlangan" deb hisoblardi); chiqish barcha tablarga tarqaladi                         |
| Routing       | `app/router/guards.tsx`: kirmagan → login; parol almashtirilmagan ulanmagan → majburiy sozlash; ruxsati yo‘q → 403                                                           |
| Ruxsatlar     | Menyu bandlari `components/layout/nav.ts` da `visible(user)` orqali; tugmalar uchun `usePermissions().can(...)`                                                              |
| Tillar        | O‘zbek (asosiy) va rus. Xato xabarlari server kodi bo‘yicha tarjima qilinadi (`errors.codes.*`). Test ikkala lug‘at to‘liq va bir xil ekanini tekshiradi                     |
| Vaqt          | Hamma joyda `Asia/Tashkent` bo‘yicha ko‘rsatiladi (`lib/format.ts`)                                                                                                          |

Yangi modul qo‘shish: `features/<nom>/` papkasi, `app/router/index.tsx` ga route, `components/layout/nav.ts` ga menyu bandi, ikkala lug‘atga tarjimalar.

## Bronlar: asosiy qoidalar

| Mavzu         | Qoida                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Summa         | Menyu paketi — belgilangan mehmon soni uchun qat'iy narx (masalan «To'liq paket — 200 kishi»). Bron summasi paketdan olinadi va faqat paket almashtirilganda o'zgaradi |
| Paket turi    | «To'liq» — taomlar, kortej, san'atkor, kamerachi; «Faqat taomlar» — to'yxona taomlari. Paket tanlash majburiy                                                          |
| Sana          | O'tgan kunga bron ochilmaydi. Zal bandligi PostgreSQL `EXCLUDE` cheklovi bilan kafolatlanadi (parallel so'rovlarda ham). Bekor qilingan bron vaqtni bo'shatadi         |
| Stol va ovqat | Stol turi (10 yoki 12 kishilik) va kelin-kuyov tanlagan 1-/2-ovqat bronda saqlanadi. Oshpaz bozorlikni shunga qarab yozadi                                             |
| Holatlar      | Kutilmoqda → Tasdiqlangan → Yakunlangan; bekor qilish va qayta ochish mumkin. To'liq to'langan bron o'zi tasdiqlanadi. Yakunlash — faqat to'y kuni kelgach             |
| To'lovlar     | Naqd / karta / o'tkazma, so'mda. To'lov qarzdan, qaytarish olingan puldan oshmaydi. To'lov o'chirilmaydi — bekor qilinadi va tarixda qoladi                            |
| O'chirish     | Tasdiqlangan/yakunlangan, to'lov yoki xarajat yozilgan, ombordan mahsulot olingan bron o'chirilmaydi — bekor qilinadi                                                  |
| Hujjatlar     | Shartnoma va to'lov kvitansiyasi PDF ko'rinishida serverda yaratiladi                                                                                                  |

Bron ochadigan rolga `events:*` bilan birga `clients:read` va `halls:read`, to'lov qabul qiladigan rolga `finance:create` ruxsati kerak.

**Pul faqat `finance:read` ruxsati borlarga ko'rinadi.** Bu ruxsati yo'q xodimga (standart Admin, Zavzal, Oshpaz) bron ro'yxati, bron sahifasi va bosh sahifada narx, summa, to'lov va qarz umuman yuborilmaydi (server javobidan olib tashlanadi); shartnoma va kvitansiya PDF'i ham ochilmaydi.

## Ishchilar

| Mavzu     | Qoida                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ro'yxat   | Ofitsiant (yigit/qiz), oshpaz va boshqa ishchilar: ism, telefon (takrorlanmaydi), lavozim, rasm, izoh (`/workers`). Ular tizimga kirmaydi — bu faqat ro'yxat            |
| To'yga    | Bron sahifasidagi «Ishchilar» kartasida faol ishchilar to'yga biriktiriladi, xohlasa shu to'ydagi vazifasi yoziladi. Bitta ishchi bir to'yga ikki marta biriktirilmaydi |
| Faol emas | Ishlamay qo'ygan ishchi «faol emas» qilinadi: yangi to'ylarga biriktirilmaydi, o'tgan to'ylardagi yozuvlari saqlanadi                                                   |
| Zavzal    | Tizim roli (`ZAVZAL`): bosh sahifa, bronlar (pulsiz), zallar va ishchilarni ko'radi, ishchi qo'shadi va to'yga biriktiradi                                              |
| Ruxsatlar | `staff:read/create/update/delete`                                                                                                                                       |

## Bosh sahifa

`dashboard:read` ruxsati borlarga: bugungi va ertangi to'ylar kartasi (vaqt, zal, mehmonlar, paket, biriktirilgan ishchilar, bozorlik ro'yxatlari soni), shu hafta kunlari bo'yicha, oldindagi bronlar soni va kam qolgan ombor mahsulotlari. `finance:read` borlarga qo'shimcha — shu oy bo'yicha kutilayotgan summa, olingan pul, qarz, xarajat va sof foyda hamda to'y kartasida qarz. Kutilayotgan bozorlik ishlari (tekshirish, xarid, tasdiqlash) tepadagi qo'ng'iroqchada ko'rinadi.

## Menyu, galereya va taqdimot

| Mavzu          | Qoida                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menyu paketi   | Nom, mehmonlar soni va shu son uchun qat'iy narx, turi (to'liq / faqat taomlar), ixtiyoriy belgi (masalan "VIP") va tarkib: qaysi bo'limdan necha xil, xohlasa aniq taom nomlari (`/menu`)                                                                                                                                                                                                                                   |
| Bo'limlar      | Barcha paketlar uchun umumiy ro'yxat (salatlar, suyuq taomlar…), ikki tilda nomlanadi, tartibi o'zgartiriladi. Har bo'limga oshxona bosqichi (salat / 1-ovqat / 2-ovqat / boshqa) beriladi                                                                                                                                                                                                                                   |
| Narx tarixi    | Paket narxi o'zgarganda eski narx tarixda qoladi (`menu_package_prices`)                                                                                                                                                                                                                                                                                                                                                     |
| Bron bilan     | Bron summasi paket narxidan olinadi; bronda paket nomi va narxi o'sha paytdagi holatida saqlanadi                                                                                                                                                                                                                                                                                                                            |
| Galereya       | Albomlar (umumiy zal, stol bezatilishi, kortej…) ichida rasm va video (`/gallery`). Rasm WebP'ga o'giriladi, EXIF olib tashlanadi. Albomlar taqdimotda paket sahifasi ichida ko'rinadi: albom bitta paketga biriktirilsa — faqat o'sha paketda, biriktirilmasa — hamma paketda. Paket o'chirilsa, uning albomlari umumiy bo'lib qoladi                                                                                       |
| Taomlar        | Paketlarda yozilgan har bir taomga rasm va qisqa tavsif beriladi (Menyu → «Taomlar»). Rasmlar taqdimotda paket ostida ko'rinadi; taom nomi katta-kichik harfga qaramaydi                                                                                                                                                                                                                                                     |
| Video          | Brauzer faylni to'g'ridan-to'g'ri saqlash joyiga yuklaydi (2 GB gacha, MP4/MOV/WebM); server fayl mazmunini tekshiradi, `ffmpeg` bilan muqova va davomiylikni oladi                                                                                                                                                                                                                                                          |
| Video sifati   | Yuklangan video fonda, navbat bilan tayyorlanadi: ideal bo'lsa tegilmaydi, indeksi oxirida bo'lsa qayta o'raladi, boshqa kodek / 1080p dan katta / juda og'ir bo'lsa H.264+AAC MP4 (1080p, 8 Mbit/s gacha) ga o'giriladi. Shu paytda ham asl fayl o'ynaydi. Muvaffaqiyatsiz bo'lsa fayl yuklangan holicha qoladi va galereyada «qayta urinish» tugmasi chiqadi; server o'chib-yonsa chala ishlar qaytadan navbatga qo'yiladi |
| Brend          | To'yxona nomi va logotipi (Profil → «Brend», faqat SUPER_ADMIN): kirish sahifasi, yon menyu va taqdimotda ko'rinadi. Logotip bo'lmasa aylanayotgan gavhar turadi                                                                                                                                                                                                                                                             |
| Taqdimot       | `/showcase` — mijozga ko'rsatiladigan to'liq ekranli sahifa: faol zallar va menyu paketlari. Boshqaruv tugmalari yo'q, tilni o'zgartirish mumkin; televizor va katta monitorda hamma narsa ekranga mos kattalashadi                                                                                                                                                                                                          |
| Paket kartasi  | Taqdimotda har bir paket — muqova rasmli baland karta: nom, turi, necha kishi uchunligi va narxi                                                                                                                                                                                                                                                                                                                             |
| Paket sahifasi | Kartani bosganda `/showcase/menu/:id` ochiladi: to'liq ekranli muqova va narx, restoran menyusi ko'rinishidagi varaq (bo'limlar, taom rasmi va tavsifi), taomlar rasmlari, galereya va boshqa paketlar                                                                                                                                                                                                                       |
| Muqova         | Paket muqovasi Menyu → «Paketlar»da kartaning tepasida yuklanadi (`menu:update`). Muqova bo'lmasa paketdagi birinchi rasmli taom, u ham bo'lmasa zumrad fon va gavhar ko'rsatiladi                                                                                                                                                                                                                                           |
| Boshlang'ich   | `pnpm db:seed` bo'sh bazaga 11 ta bo'lim, 6 ta paket (to'liq va faqat taomlar — 100 / 150 / 200 kishi) va 5 ta albom qo'shadi; mavjud ma'lumotga tegmaydi                                                                                                                                                                                                                                                                    |
| Ruxsatlar      | Menyu — `menu:read/create/update/delete`; galereya — `media:read/upload/delete`. Taqdimot shu ruxsatlardan (va `halls:read`) borlarini ko'rsatadi                                                                                                                                                                                                                                                                            |

Serverda `ffmpeg` va `ffprobe` o'rnatilgan bo'lishi kerak — bo'lmasa videolar qayta ishlanmay, yuklangan holicha saqlanadi. Video yuklash uchun MinIO'da CORS `APP_URL` ga ochiq bo'lishi kerak (`docker-compose.yml` dagi `MINIO_API_CORS_ALLOW_ORIGIN`). Frontend manzili o'zgarsa, MinIO'ni qayta ishga tushiring.

## Hisob-kitob va ombor

| Mavzu              | Qoida                                                                                                                                                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Asosiy qoida       | Faqat bo'lib o'tgan narsa hisoblanadi. Kelajakdagi bron bekor bo'lishi mumkin, shuning uchun uning zakladi tushumga qo'shilmaydi                                                                                                                                 |
| Tushum             | Kuni kelgan tadbirlar uchun olingan pul; tadbir kuniga yoziladi. Kalendar kuni bo'yicha: bugun kechqurungi to'y bugun boshlanishi bilan hisobga kiradi. Zaklad oldinroq olingan bo'lsa ham, to'y kuni tushumga kiradi                                            |
| Bekor qilingan     | Bekor qilingan to'ydan qaytarilmay qolgan zaklad ham haqiqiy pul — u o'sha to'y kuniga yoziladi (kuni kelgach)                                                                                                                                                   |
| Xarajat            | Tur, summa, sana va izoh. Kelajak sanasi qabul qilinmaydi. Turlarni faqat `finance:manage-categories` ruxsati bor foydalanuvchi boshqaradi. Bozorlik faqat SUPER_ADMIN tasdiqlagach xarajatga aylanadi                                                           |
| To'y xarajati      | Xarajat to'yga bog'lanishi mumkin (kamerachi, san'atkor, kortej, oshpazga to'lov, bozorlik…). U to'y kuniga yoziladi, to'y ko'chsa birga ko'chadi va shu to'yning sof foydasidan ayiriladi (`GET /finance/events/:id`)                                           |
| Sof foyda          | Tushum − xarajatlar. Qarzdorlik (o'tgan to'ylardan olinmagan pul) alohida ko'rsatiladi                                                                                                                                                                           |
| Davr               | Hafta (dushanba–yakshanba), oy yoki yil; hafta va oy — kunlar, yil — oylar bo'yicha grafik. Hisob Toshkent vaqti bo'yicha, davr kelajakda tugasa ham shu lahzada to'xtaydi                                                                                       |
| Kelajakdagilar     | Hali bo'lmagan to'ylar soni, shartnoma summasi va olingan zaklad alohida blokda — ma'lumot uchun                                                                                                                                                                 |
| Ombor              | Ikki bo'lim: idish-tovoq va oziq-ovqat. Qoldiq faqat kirim/chiqim orqali o'zgaradi; harakatlar o'zgartirilmaydi va o'chirilmaydi (xato teskari harakat bilan tuzatiladi)                                                                                         |
| Chiqim             | Qoldiqdan ko'p chiqarib bo'lmaydi — qator qulflanadi, bir vaqtda kelgan so'rovlarda ham. Donalab sanaladigan birlikda kasr qabul qilinmaydi                                                                                                                      |
| Partiyalar va narx | Har kirim o'z narxidagi partiya bo'ladi; chiqim eng eski partiyadan sarflanadi (FIFO). Narxni faqat SUPER_ADMIN kiritadi va ko'radi (Ombor → «Partiyalar va narx»); narxsiz kirgan partiyaga keyin narx qo'yiladi. Ombor xaridlari o'z-o'zidan xarajat bo'lmaydi |
| Kam qoldi          | Mahsulotga chegara qo'yilsa, qoldiq shu miqdorga tushganda belgilanadi va bosh sahifada ko'rinadi                                                                                                                                                                |
| Mahsulot turi      | Oziq-ovqat mahsulotiga tur (sabzavot, go'sht, don…) va har qanday mahsulotga rasm qo'yiladi. Qoldiq nol bo'lmaguncha o'lchov birligini o'zgartirib bo'lmaydi                                                                                                     |
| Inventarizatsiya   | Sanab chiqilgan haqiqiy miqdor kiritiladi — farq (ortiqcha yoki kamomad) avtomatik kirim/chiqim bo'lib tarixga yoziladi                                                                                                                                          |
| So'nggi harakatlar | Butun ombor bo'yicha oxirgi kirim-chiqimlar bitta ro'yxatda. Oziq-ovqat bo'limi oshpaz katalogi bo'lib xizmat qiladi                                                                                                                                             |
| To'y uchun olish   | Oshpaz (`warehouse:take`) faqat bugungi yoki ertangi to'y uchun oziq-ovqat oladi; olingan mahsulot o'z partiyasi narxida hisoblanadi. Xato olinganini oshpaz shu kuni o'zi, SUPER_ADMIN istalgan vaqtda qaytaradi                                                |
| To'y xarajatiga    | To'y sahifasida «Ombordan olinganlar» kartasi; SUPER_ADMIN qiymatni bir tugma bilan «Ombor mahsulotlari» xarajatiga yozadi (mahsulot qaytarilsa, summa tenglashtiriladi)                                                                                         |

Ruxsatlar: hisob-kitob — `finance:read/create/update/delete`, ombor — `warehouse:read/create/update/delete` (kirim/chiqim — `warehouse:update`, to'y uchun olish — `warehouse:take`).

## Bozorlik

Oqim (har bir qadamni o'z roli bajaradi):

| Qadam | Kim                         | Nima qiladi                                                                                                                           | Holat              |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1     | Oshpaz (`shopping:create`)  | To'yni tanlaydi, taom bo'yicha mahsulot va miqdor yozadi                                                                              | Yangi              |
| 2     | SUPER_ADMIN                 | Bozorlik sahifasini ochadi (ro'yxat «ko'rildi»), kamaytiradi, qo'shadi, olib tashlaydi va adminga yuboradi — yoki o'zi xarid qiladi   | Ko'rib chiqilmoqda |
| 3     | Admin (`shopping:purchase`) | Har mahsulotni alohida «olindi» (miqdor va narx — jami yoki 1 birlik) yoki «topilmadi» deb belgilaydi; hammasi tugagach — o'zi o'tadi | Xarid qilinmoqda   |
| 4     | SUPER_ADMIN                 | Tasdiqlaydi — shundan keyingina summa «Bozorlik» turidagi xarajatga yoziladi va sof foydadan ayiriladi                                | Tasdiqlangan       |

- Ro'yxatni yozilishi bilan faqat SUPER_ADMIN ko'radi; oshpaz o'zinikini, xaridchi (admin) esa SUPER_ADMIN yuborganlarini ko'radi. Qo'ng'iroqchadagi son — hali ochilmagan yangi ro'yxatlar.
- Oshpaz ro'yxatini SUPER_ADMIN ko'rmaguncha tuzatadi, adminga yuborilmaguncha bekor qiladi.
- SUPER_ADMIN xarid tugaguncha ro'yxatni tuzatadi; sotib olingan qatorlar qulflangan. Oshpaz so'ragan miqdor saqlanib, farqi ko'rsatiladi.
- Xato belgi bekor qilinadi; narx tasdiqlanguncha tuzatiladi. Tasdiqlangan bozorlikni o'zgartirish uchun SUPER_ADMIN tasdiqni bekor qiladi.
- Bir to'yga bir nechta ro'yxat yozish mumkin (masalan, yetmay qolganlar). Bozorlik istalgan kuni qilinadi; xarajat to'y kuniga yoziladi.
- «Umumiy» bo'limida to'yga bog'lanmagan ro'yxat yoziladi (tuz, salfetka…); tasdiqlangach umumiy xarajatga yoziladi.
- Har bir ro'yxat PDF qilib yuklab olinadi.

## Oshpaz ilovasi

Oshpaz (`COOK` roli) tizimga kirganda o'z ilovasiga tushadi (`/kitchen`): telefonda pastki tablar, kompyuterda yuqori menyu.

| Bo'lim      | Nima bor                                                                                                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bosh sahifa | Salomlashish, shu haftadagi to'ylar va bozorligi yozilmaganlari, keyingi to'y kartasi (menyu, 1-/2-ovqat), ro'yxatlar qayerga yetgani                                                        |
| To'ylar     | Haftalar bo'yicha ro'yxat yoki oy kalendari; «faqat bozorlik yozilmaganlar» filtri. Pul va mijoz telefoni ko'rsatilmaydi                                                                     |
| Bozorlik    | Taom bo'yicha yozish: Salat → 1-ovqat → 2-ovqat → Boshqa; mahsulot turlari rasmli muqovalar, kg yoki gramm, katalogda yo'q mahsulot qo'lda. Oldingi ro'yxatdan nusxa mehmon soniga moslanadi |
| Ombor       | Bugungi yoki ertangi to'y uchun ombordan olish (qoldiq ko'rinadi, narx — yo'q); bugun olganini qaytarish                                                                                     |

Super admin uchun taom bo'yicha bo'linish ko'rinmaydi — unga har mahsulotning jami miqdori boradi.

## Telegram bot

`.env` da `TELEGRAM_BOT_TOKEN` bo'lsa, bot API ichida ishga tushadi (long polling — webhook va ochiq port kerak emas).

- **Ulash:** foydalanuvchi Profil → «Telegram'ni ulash» ni bosadi; bir martalik havola (15 daqiqa) botni ochadi, «Start» bosilgach hisob ulanadi. Bir chat — bitta hisob. Profil'dan yoki `/chiqish` bilan uziladi.
- **Bildirishnomalar:** yangi ro'yxat va uning tahriri/bekor qilinishi — SUPER_ADMIN'ga; yuborilgan ro'yxat — xaridchilarga; xarid hisoboti (narxlar bilan, narx tuzatilsa xabar tahrirlanadi) va ombordan olingan/qaytarilgan mahsulot (qiymati bilan) — SUPER_ADMIN'ga.
- **Eslatmalar** (`TELEGRAM_REMINDER_TIMES`): oshpazlarga — ertangi to'yning yozilmagan bozorligi, SUPER_ADMIN'ga — ko'rilmagan ro'yxatlar. `/tekshir` — hozir tekshirish.
- **Buyruqlar** (ruxsatga qarab): `/toylar`, `/ombor` (kam qolganlar), `/hisobot` (shu oy), `/tekshir`, `/chiqish`.
- **Mini App:** `TELEGRAM_WEB_URL` (yoki `APP_URL`) https bo'lsa, bot tugmalari tizimni Telegram ichida ochadi va ulangan hisob bilan parolsiz kiritadi (`/tg`, Telegram imzosi serverda tekshiriladi). http da tugmalar oddiy havola bo'ladi.

## Xavfsizlik

| Mavzu              | Yechim                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Parollar           | argon2id (64 MiB, 3 iteratsiya) + pepper (argon2 `secret` sifatida, bazada saqlanmaydi). Siyosat: 12+ belgi, katta/kichik harf, raqam, belgi |
| Access token       | JWT HS256, 15 daqiqa, faqat `Authorization` sarlavhasida. Ichida foydalanuvchi va sessiya ID                                                 |
| Refresh token      | 7 kun, `httpOnly` + `SameSite=Strict` cookie (`/api/v1/auth`), bazada faqat SHA-256 hash                                                     |
| Rotation           | Har refreshda yangi token. Ishlatilgan token qayta kelsa — foydalanuvchining barcha sessiyalari bekor qilinadi                               |
| Sessiyani bekor    | Redis'dagi qora ro'yxat orqali darhol kuchga kiradi (15 daqiqa kutilmaydi)                                                                   |
| Brute-force        | IP bo'yicha rate-limit + hisob bo'yicha bloklash: 5 xatodan keyin 1 → 5 → 15 → 60 daqiqa                                                     |
| CSRF               | Cookie ishlatadigan endpointlar (refresh, logout) uchun double-submit token (`X-CSRF-Token`)                                                 |
| RBAC               | `resource:action` ruxsatlar, `@Permissions()` + global guard. Foydalanuvchi, rol va audit boshqaruvi faqat SUPER_ADMIN'da, rolga berilmaydi  |
| Oxirgi SUPER_ADMIN | O'chirib, bloklab yoki pasaytirib bo'lmaydi (Serializable tranzaksiyada tekshiriladi)                                                        |
| Audit log          | Kim, qachon, qaysi IP va qurilmadan, oldingi va yangi qiymat. Parol, token va sirlar avtomatik yashiriladi                                   |
| Validatsiya        | Barcha DTO'lar `whitelist` + `forbidNonWhitelisted`                                                                                          |

Production'da frontend va API bir xil "site"da bo'lishi kerak (masalan `admin.gavhar.uz` va `api.gavhar.uz`) — aks holda `SameSite=Strict` cookie yuborilmaydi.

## Tezkor kirish (faqat ishlab chiqish uchun)

Ishlab chiqish paytida har safar parol kiritmaslik va rollarni tez sinash uchun `.env` da `DEV_LOGIN_ENABLED=true` qilib, backend'ni qayta ishga tushiring:

- kirish sahifasida «Tezkor kirish» paneli chiqadi — rolni bosib parolsiz kirasiz;
- tepadagi hisob menyusida «Rolni almashtirish» paydo bo'ladi;
- har sahifada «Sinov rejimi» belgisi eslatib turadi.

Har bir rol uchun alohida sinov hisobi ochiladi (`dev-…@dev-login.invalid`); haqiqiy hisoblarga tegilmaydi, parol va majburiy parol almashtirish so'ralmaydi. Sinov hisobi «oxirgi SUPER_ADMIN» himoyasida hisobga olinmaydi.

**Bu rejim xavfsizlikni butunlay o'chiradi.** `NODE_ENV=production` bo'lsa, `DEV_LOGIN_ENABLED=true` bilan server ishga tushmaydi. Ishni tugatgach `false` qiling — server keyingi ishga tushishda sinov hisoblarini bloklaydi va sessiyalarini bekor qiladi.

## Commit qoidalari

[Conventional Commits](https://www.conventionalcommits.org/): `feat(backend): …`, `fix(frontend): …`. Husky commit'dan oldin lint-staged (ESLint + Prettier) va commitlint'ni ishga tushiradi.
