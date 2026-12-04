# Ikhtiyor uchun: serverga qo'yish

Bu hujjat Gavhar'ni serverga qo'yadigan odam uchun. Unda nima yangi qo'shilgani va serverda nima qilish kerakligi yozilgan.

Oxirgi o'zgarishlar ikki commit'da (`main`):

- `f9a6187` mijozlar sayti (gavhar.uz) va uni admin paneldan boshqarish;
- `a129e77` saytdagi xarita (to'yxona joylashuvi) va admin'da joyni xaritadan tanlash.

---

## 1. Nima qo'shildi

### Yangi qism: mijozlar sayti (`website/`)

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

### Backend

- **Yangi modul** `backend/src/modules/website`. Endpoint'lar:
  - ochiq, login kerak emas:
    - `GET /api/v1/public/site`: daqiqasiga 120 ta so'rov;
    - `POST /api/v1/public/leads`: bron so'rovi, 10 daqiqada 5 ta;
  - admin uchun: `/api/v1/website/...` (sayt matnlari, rasmlar, so'rovlar).
- **Yangi migratsiya:** `backend/prisma/migrations/20261204100000_website`.
- **Yangi env o'zgaruvchisi `SITE_URLS`:** CORS shu manzillarga ham ochiladi.
- Sayt matnlari `settings` jadvalida, `website` kaliti ostida saqlanadi. Xaritadagi nuqta (`contact.location`) ham shu yerda.

### Admin panel

- Yangi **"Veb-sayt"** bo'limi. Unda boshqariladi:
  - bo'limlarni yoqish/o'chirish;
  - matnlar, xizmatlar va ikonkalar;
  - fikrlar, savol-javob;
  - bosh ekran rasmlari;
  - saytdan kelgan so'rovlar;
  - aloqa.
- **"Xaritadagi joy"**: to'yxona joyini xaritaga bosib belgilash. Saytdagi pin shu nuqtaga tushadi.

### Yangi kutubxona

Xarita uchun `leaflet` qo'shildi: `website` va `frontend`da. Xarita OpenStreetMap'dan keladi. API kaliti kerak emas, Yandex yoki Google'ga bog'liq emas.

---

## 2. Serverda nima qilish kerak

Tartib bilan bajaring.

### 2.1. Kodni yangilash va bog'liqliklar

```bash
git pull origin main
pnpm install --frozen-lockfile   # yangi: leaflet, @types/leaflet
```

### 2.2. `.env`ga qo'shiladigan qatorlar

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

### 2.3. Migratsiya

```bash
pnpm db:deploy     # qo'llanmagan barcha migratsiyalar, jumladan 20261204100000_website
```

Bu yangi jadvallar qo'shadi, eski ma'lumotga tegmaydi. Baribir oldin bazaning zaxira nusxasini oling (`pg_dump`).

### 2.4. Build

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

### 2.5. nginx: yangi domen `gavhar.uz`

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

### 2.6. Tekshirish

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

## 3. Serverga qo'ygandan keyin (admin paneldan, bir marta)

Bular bazada saqlanadi, git orqali o'tmaydi. Prod bazasida qaytadan kiritiladi:

1. **Veb-sayt → Aloqa → "Xaritadagi joy":** to'yxona joyiga bosib pin qo'ying. Manzil matnini yozing.
2. **Zallar:** zal nomi ("Gavhar"), sig'imi, tavsifi va rasmlari.
3. **Menyu paketlari:** haqiqiy taom rasmlari. Lokal bazadagi rasmlar sinov uchun edi.
4. **Veb-sayt:** keraksiz bo'limlarni o'chiring, matnlarni tekshiring.

---

## 4. Bilib qo'yish kerak

- **OpenStreetMap:** xarita plitkalari `tile.openstreetmap.org`dan keladi, admin'dagi manzil qidiruvi `nominatim.openstreetmap.org`dan. Kichik saytga bepul va yetarli. Agar sayt juda ko'p trafik olsa, pullik plitka xizmatiga o'tish kerak bo'ladi. Buning uchun kodda bitta URL almashtiriladi.
- **`DEV_LOGIN_ENABLED`** prod'da `false` bo'lishi shart. `COOKIE_SECURE=true` (https uchun).
- Savollar bo'lsa, Aziz bilan bog'laning.
