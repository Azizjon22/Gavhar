# Prompt: to'yxona tizimi uchun Telegram bot (Gavhar logikasi)

> Quyidagi matnni to'liq nusxalab AI dasturchiga bering. Matn Gavhar loyihasidagi
> ishlab turgan botning to'liq mantiqini tasvirlaydi. Stek NestJS + Prisma + PostgreSQL +
> Redis + React. Boshqa stekda ham xuddi shu xatti-harakatni takrorlash kerak.

---

## 0. Vazifa

Sen tajribali backend dasturchisan. To'yxonani boshqarish tizimiga **ichki Telegram bot**
qo'sh. Bot xodimlarga (super admin, oshpaz, xaridchi) ish voqealarini darhol yetkazadi,
kunlik eslatmalar yuboradi, qisqa hisobotlar beradi, yopilgan to'ylarning yakuniy
hisob-kitobini super admin chatida doimiy arxiv qilib saqlaydi va tizimni Telegram ichida
**Mini App** sifatida ochadi.

Bot mijozlar uchun emas, faqat tizimdagi xodimlar uchun. Login tizimning o'zida
(email + parol). Bot faqat xabar yuboradi va Mini App orqali kirishni beradi.

Javoblar va bot matnlari ikki tilda: **o'zbek (uz)** va **rus (ru)**.

---

## 1. Asosiy tamoyillar (majburiy)

1. **Token bo'lmasa bot butunlay o'chiq.** `TELEGRAM_BOT_TOKEN` bo'sh bo'lsa, ishga
   tushganda bitta ogohlantirish log yoziladi, boshqa hech narsa ishlamaydi va xato chiqmaydi.
2. **Bildirishnoma hech qachon asosiy so'rovni buzmaydi.** Barcha `notify*` chaqiruvlari
   fire-and-forget (`void telegram.notifyX(id)`) bo'ladi. Ichida try/catch bor. Xato
   bo'lsa faqat `warn` log yoziladi, foydalanuvchi so'rovi baribir muvaffaqiyatli tugaydi.
3. **Long polling, webhook emas.** Bot API jarayonining ichida `getUpdates`
   (`timeout: 25`, `allowed_updates: ['message']`) bilan ishlaydi. Shuning uchun lokal
   kompyuterda ham ishlaydi. Faqat `chat.type === 'private'` xabarlari qabul qilinadi.
   Tarmoq xatosida 5 soniya kutib, qayta uriniladi. `onModuleDestroy` da AbortController
   bilan to'xtatiladi.
   - Bir token bilan faqat **bitta** poller ishlashi kerak. Ikkinchi jarayon ochilsa,
     Telegram 409 Conflict qaytaradi. Shuning uchun alohida CLI skript bot ishini qilmasin.
4. **Telegram API alohida qatlam** (`TelegramApi`), ikkita metodi bor:
   - `call(method, body, signal?)`: JSON POST, 15 soniya timeout. `ok:false` bo'lsa
     `description` bilan xato tashlaydi.
   - `sendDocument(chatId, {filename, content, contentType}, caption?)`:
     multipart/form-data, 30 soniya timeout.
     Testlarda bu qatlam soxtasi bilan almashtiriladi (yuborilgan xabarlar massivga yoziladi).
     Test rejimida polling, taymer va avtomatik arxiv ishga tushmaydi.
5. **Har kim o'z tilida oladi.** Foydalanuvchining `language` maydoni (`uz` | `ru`) bor.
   Bir xabar bir nechta odamga ketsa, matn har oluvchi uchun alohida `render(lang)`
   bilan quriladi.
6. **Hamma vaqt to'yxona vaqt zonasida** (`TZ`, masalan `Asia/Tashkent`): "bugun",
   "ertaga", eslatma soati, sanalar.

---

## 2. Sozlamalar (env)

| O'zgaruvchi               | Ma'nosi                                                                                                                                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TELEGRAM_BOT_TOKEN`      | @BotFather tokeni. Bo'sh bo'lsa bot o'chiq.                                                                                                                                                              |
| `TELEGRAM_WEB_URL`        | Bot tugmalari ochadigan sayt manzili. Bo'sh bo'lsa `APP_URL` olinadi, oxiridagi `/` olib tashlanadi. `https://` bilan boshlansa, tugmalar **Mini App** (`web_app`) bo'lib ochiladi, aks holda oddiy URL. |
| `TELEGRAM_REMINDER_TIMES` | Kunlik eslatma vaqtlari, vergul bilan, `HH:MM` formatida. Default `09:00,20:00`. Bo'sh qoldirilsa eslatma yo'q. Format zod bilan tekshiriladi.                                                           |
| `ERROR_ALERT_BOT_TOKEN`   | **Alohida** xato-xabarchi botning tokeni (12-bo'lim).                                                                                                                                                    |
| `ERROR_ALERT_CHAT_ID`     | Xato xabarlari boradigan chat id. Ikkala qiymat ham berilgandagina yoqiladi.                                                                                                                             |
| `TZ`                      | Vaqt zonasi.                                                                                                                                                                                             |

---

## 3. Ma'lumotlar bazasi

`User` modeliga:

- `telegramChatId String? @unique`: ulangan shaxsiy chat id (= Telegram user id). Bir chat
  faqat bitta hisobga ulanadi.
- `telegramLinkedAt DateTime?`
- `language String @default("uz")`: bot xabarlari shu tilda yoziladi.

`ShoppingList` (bozorlik ro'yxati) modeliga:

- `telegramMessages Json?`: `{ submitted?: MessageRef[], purchased?: MessageRef[] }`.
  Super adminlarga yuborilgan xabarlar shu yerda saqlanadi, keyin ular **tahrirlanadi**.
  `MessageRef = { chatId: string, messageId: number }`.

`StockUsage` (ombordan to'yga olingan mahsulotlar) modeliga:

- `telegramMessages Json?`: `MessageRef[]`. Mahsulot qaytarilganda shu xabarlarga javob
  (reply) qilib yoziladi.

`Event` (to'y) modeliga:

- `archivedNotifiedAt DateTime?`: yakuniy hisob botga yozilgan vaqt. Belgi bazada
  turgani uchun server yoki Redis qayta ishga tushsa ham dublikat chiqmaydi.

Holatlar:

- `EventStatus`: `REQUEST`, `CONFIRMED`, `COMPLETED`, `CANCELLED`.
- `ShoppingListStatus`:
  - `SUBMITTED`: oshpaz yozdi.
  - `REVIEWED`: super admin ochdi.
  - `APPROVED`: xaridchiga yuborildi.
  - `PURCHASED`: hammasi olindi, tasdiq kutmoqda.
  - Undan keyin tasdiqlangan holat.

---

## 4. Hisobni ulash, uzish, til

**Ulash (Profil sahifasidan):**

1. `POST /telegram/link` (login qilgan foydalanuvchi) chaqiriladi.
2. Server tasodifiy token yaratadi (`randomToken(24)`). Redis'ga
   `telegram:link:<sha256(token)> = userId` ni **15 daqiqa** TTL bilan yozadi.
3. Javob: `{ url: "https://t.me/<botUsername>?start=<token>", expiresAt }`. Bot username
   `getMe` dan olinadi va keshlanadi.
4. Foydalanuvchi havolani bosadi, bot `/start <token>` oladi.
5. `GETDEL` bilan token bir martalik ishlatiladi. Foydalanuvchi faol bo'lmasa yoki token
   yo'q bo'lsa, `linkExpired` matni chiqadi.
6. Bitta tranzaksiya ichida:
   - shu chatga ulangan boshqa hisob uziladi;
   - foydalanuvchiga `telegramChatId` va `telegramLinkedAt` yoziladi;
   - audit log yoziladi (`telegram.link`).
7. Salomlashish:
   - `linkedNow(name)` matni, buyruqlar ro'yxati va "uy" tugmasi yuboriladi;
   - `setMyCommands` (`scope: chat`) va `setChatMenuButton` o'rnatiladi (6-bo'lim).
8. Ulangan foydalanuvchi super admin bo'lsa, 10-bo'limdagi `backfillArchive()` fonda ishga tushadi.

**Holat:** `GET /telegram/status` javobi `{ enabled, botUsername, linked, linkedAt }`.

**Uzish:**

- Profildan `DELETE /telegram/link`: maydonlar null qilinadi, audit yoziladi, chatga
  `unlinkedFromProfile` yuboriladi.
- Botdan `/chiqish`: xuddi shu, `unlinked` matni bilan.

**Til:**

- `PATCH /telegram/language {language: 'uz'|'ru'}` foydalanuvchining `language` maydonini
  yangilaydi.
- Ulangan bo'lsa, shu chatning buyruqlar menyusi va menyu tugmasi ham yangi tilga qayta
  o'rnatiladi.
- Frontend har safar til o'zgarganda (va login qilinganda) shu endpointni chaqiradi.

---

## 5. Rollar: kim kim?

Ruxsatlar rol orqali keladi. `SUPER_ADMIN` hamma ruxsatga ega deb hisoblanadi.

- **Super admin**: `role.key === 'SUPER_ADMIN'`.
- **Oshpaz**: super admin emas, `shopping:create` bor, `shopping:purchase` **yo'q**.
- **Xaridchi**: super admin emas, `shopping:purchase` bor.

Oluvchilarni tanlashda faqat `deletedAt: null`, `status: ACTIVE`,
`telegramChatId != null` bo'lgan foydalanuvchilar olinadi.

---

## 6. Buyruqlar va menyu

Har bir ulangan chat uchun `setMyCommands` **shaxsiy** (`scope: {type:'chat', chat_id}`)
o'rnatiladi. Foydalanuvchi faqat o'ziga ruxsat berilgan buyruqlarni ko'radi:

| Buyruq     | Kimga ko'rinadi                    | Nima qiladi                                                                                                                                                                                              |
| ---------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/toylar`  | `events:read` yoki `shopping:read` | Bugundan boshlab yaqin 10 ta to'y (bekor qilinganlar kirmaydi): `• 5-noyabr, 18:00 — № 12 Anvar va Nodira, 300 mehmon`. `REQUEST` holatidagilarga ` (kutilmoqda)` qo'shiladi. Bo'sh bo'lsa `noUpcoming`. |
| `/tekshir` | hamma                              | Eslatmalarni hozir shu odamga tekshiradi (9-bo'lim). Hech narsa bo'lmasa `nothingPending`.                                                                                                               |
| `/ombor`   | `warehouse:read`                   | `min_quantity > 0 AND quantity <= min_quantity` bo'lgan mahsulotlar (30 tagacha): `• Guruch — 5 kg qoldi (chegara: 20 kg)`.                                                                              |
| `/hisobot` | `finance:read`                     | Shu oy uchun: to'ylar soni, kutilayotgan tushum, olingan pul, qarzdorlik, xarajatlar, sof foyda.                                                                                                         |
| `/arxiv`   | `finance:read`                     | Yakunlangan to'ylar arxivi: matn va PDF (10-bo'lim).                                                                                                                                                     |
| `/chiqish` | hamma                              | Botni hisobdan uzadi.                                                                                                                                                                                    |

- Ruxsati yo'q buyruq yozilsa `denied`, `deniedStock` yoki `deniedFinance` matni chiqadi.
- Noma'lum matnga buyruqlar ro'yxati (`/buyruq — izoh` qatorlari) bilan javob beriladi.
- `/start` (tokensiz):
  - ulangan foydalanuvchiga `alreadyLinked(name)`, buyruqlar va uy tugmasi;
  - ulanmaganga `welcome`.
- Ulanmagan chat har qanday boshqa buyruqqa `linkFirst` oladi. Ulanmaganlar uchun til
  Telegramning `from.language_code` maydonidan olinadi (`ru*` bo'lsa ru, aks holda uz).

**Menyu tugmasi (`setChatMenuButton`):** URL https bo'lsa
`{type:'web_app', text, web_app:{url}}`, aks holda `{type:'commands'}`.

**"Uy" tugmasi:**

- oshpazga "Oshpaz ilovasi" (`/kitchen`);
- qolganlarga "Bozorlik bo'limi" (`/shopping`).

Bot ishga tushganda `syncMenuButtons()` barcha ulangan chatlarning menyu tugmasini joriy
`TELEGRAM_WEB_URL` ga yangilaydi. Bu tunnel yoki domen o'zgarganda kerak.

---

## 7. Tugmalar (havolalar)

`link(path, text)` funksiyasi:

- `webUrl` `https://` bo'lsa `{ text, url: "<webUrl>/tg?next=<encodeURIComponent(path)>", webApp: true }`
  qaytaradi. Bu tugma Telegram ichida Mini App bo'lib ochiladi.
- Aks holda oddiy URL: `<webUrl><path>`.

Yuborish (`deliver`):

- Tugmalar `inline_keyboard` bo'lib boradi, har qatorda bitta tugma.
- Telegram tugmani rad etsa (masalan, `localhost` URL), xabar qayta yuboriladi: havolalar
  matn oxiriga `Matn: url` qatorlari bo'lib qo'shiladi, `link_preview_options.is_disabled = true`.
- `editMessageText` da "message is not modified" xatosi jim o'tkaziladi.
- Funksiya `message_id` qaytaradi (keyin tahrirlash uchun).

---

## 8. Avtomatik e'lonlar (voqea sodir bo'lganda)

Hammasi `safely()` ichida ishlaydi: bot o'chiq bo'lsa hech narsa qilmaydi, xato bo'lsa
faqat log yoziladi.

### Bozorlik ro'yxati hayot sikli

1. **Oshpaz ro'yxat yubordi**, `notifyListSubmitted(id)`:
   - Barcha super adminlarga quyidagi xabar boradi:
     - sarlavha `🛒 Yangi bozorlik ro'yxati`;
     - to'y nomi, sana, mehmon soni;
     - `Yozgan: <ism>`;
     - mahsulotlar (40 tagacha): `• Kartoshka — 50 kg`.
   - Tugma: "Bozorlikni ochish" (`/shopping`).
   - Yuborilgan xabarlar `telegramMessages.submitted` ga saqlanadi.
   - To'yga bog'lanmagan ro'yxat "Umumiy bozorlik (to'yga bog'lanmagan)" deb ko'rsatiladi.
2. **Ro'yxat tahrirlandi yoki bekor qilindi**, `notifyListEdited(id)`: super admindagi
   o'sha xabarlar **tahrirlanadi** (yangisi yuborilmaydi).
   - Super admin miqdorni o'zgartirgan bo'lsa, qator oxiriga ` (oshpaz: 30 kg)` qo'shiladi.
   - Super admin qo'shgan mahsulotga ` (qo'shildi)` qo'shiladi.
   - Shunday qator bo'lsa, sarlavhaga `✏️ Tahrirlangan` qo'shiladi.
   - Bekor qilinganda xabar `❌ Bozorlik ro'yxati bekor qilindi` va sarlavha qismiga almashadi.
3. **Super admin tasdiqlab xaridchiga yubordi**, `notifyListApproved(id)`:
   - super admindagi xabar `✅ Bozorlik ro'yxati adminga yuborildi` ga tahrirlanadi;
   - barcha xaridchilarga `🛍 Yangi bozorlik — xarid qilish kerak`, sarlavha va mahsulotlar yuboriladi.
4. **Hammasi sotib olindi**, `notifyListPurchased(id)`. Super adminlarga hisobot boradi:
   - sarlavha `💰 Bozorlik xarid qilindi (<xaridchi>)`;
   - har qator `• Go'sht — 20 kg = 2 400 000 so'm (1 kg — 120 000 so'm)`;
   - olinmaganlar `• X — olinmadi`;
   - `Jami: …` va `Tasdiqlasangiz, summa xarajatlarga yoziladi.` qatorlari;
   - tugmalar "To'y kartasi" (`/events/<id>`) va "Bozorlikni ochish".
   - Xabarlar `telegramMessages.purchased` ga saqlanadi.
5. **Xariddan keyin narx tuzatildi**, `notifyPriceFixed(id)`: ro'yxat hali `PURCHASED`
   bo'lsa, o'sha hisobot xabarlari tahrirlanadi.

`saveRefs` mavjud JSON'ni o'qiydi va yangi qism bilan **birlashtiradi**: `submitted`
yozilganda `purchased` yo'qolmaydi.

### Ombor

- **Oshpaz to'y uchun ombordan oldi**, `notifyStockUsage(id)`. Faqat super adminlarga boradi:
  - sarlavha `📦 Ombordan to'yga olindi`;
  - to'y, sana, mehmon soni, `Oldi: <ism>`, mahsulotlar va miqdorlar;
  - qiymat: `Qiymati: 350 000 so'm (2 ta mahsulot narxsiz)`. Hech qaysisida narx bo'lmasa
    "narx kiritilmagan" deb yoziladi;
  - tugmalar "To'y kartasi" va "Ombor".
  - Xabarlar `stockUsage.telegramMessages` ga yoziladi.
- **Mahsulot omborga qaytarildi**, `notifyStockReturned(refs, byName)`. Har bir asl xabarga
  **reply** qilib `↩️ Bu mahsulotlar omborga qaytarildi (<ism>).` yoziladi
  (`reply_parameters.allow_sending_without_reply: true`).

---

## 9. Kunlik eslatmalar

- `setInterval` har **30 soniyada** `tick()` ni chaqiradi. Joriy vaqt (`HH:mm`, TZ bo'yicha,
  `hourCycle: 'h23'`) `TELEGRAM_REMINDER_TIMES` ichida bo'lsa ishlaydi.
- Bitta slot kuniga bir marta ishlaydi. Xotirada `Set` bor, kalit `"YYYY-MM-DD HH:mm"`.
- Ikki ish bajariladi:
  1. **`remindCooks()`**: **ertangi** kundagi to'ylar olinadi (bekor qilinganlar kirmaydi)
     va ulardan **bozorlik ro'yxati umuman yo'q** bo'lganlari tanlanadi. Har bir to'y
     uchun har bir oshpazga xabar boradi:
     - `🛒 Ertaga to'y bor — 5-noyabr, soat 18:00`;
     - to'y nomi, mehmon soni, taomlar (1- va 2-ovqat, bo'lsa);
     - `Shu to'y uchun bozorlik yozishingiz kerak.`;
     - tugma "Bozorlik yozish" (`/kitchen/shopping?event=<id>`).
       Ro'yxat yozilgan bo'lsa eslatma bormaydi.
  2. **`remindSuperAdmins()`**: `SUBMITTED` (hali ochilmagan) ro'yxatlar bo'lsa, ro'yxat
     yuboriladi:
     - `📋 N ta bozorlik ro'yxati hali ko'rilmagan:`;
     - 10 tagacha qator `• № 12 … (5-noyabr) — 14 ta mahsulot, <muallif>`, qolganiga
       `… va yana N ta`;
     - tugma "Bozorlikni ochish".
- `/tekshir` xuddi shu mantiqni faqat so'ragan odamga ishlatadi:
  - super admin: ko'rilmagan ro'yxatlar;
  - xaridchi: `APPROVED` (xarid qilinishi kerak) ro'yxatlar,
    `🛍 N ta ro'yxat xarid qilinishi kerak:`;
  - oshpaz: ertangi yozilmagan to'ylar.

---

## 10. Yopilgan to'ylar arxivi (super admin uchun doimiy hisob)

**Maqsad:** server yoki baza o'chib qolsa ham, har bir yopilgan to'yning yakuniy
hisob-kitobi super adminning Telegram tarixida qolsin.

**Hisob (bitta to'y uchun):**

- `agreed` (kelishilgan): `totalAmount`.
- `collected` (olingan): `paidAmount` (qaytarilganlar chegirilgan).
- `debt` (qarz): `max(totalAmount − paidAmount, 0)`.
- `expenses` (xarajat): shu to'yga biriktirilgan, o'chirilmagan xarajatlar yig'indisi.
  Bitta `groupBy(eventId)` so'rovi bilan olinadi.
- `profit` (qolgan): `paidAmount − expenses`.
- `name`: to'y nomi, bo'lmasa mijoz ismi.

**Trigger:** to'y `COMPLETED` holatiga o'tganda (`events.service.complete()` ichida,
tranzaksiyadan keyin) `void telegram.reportEventCompleted(id)` chaqiriladi.

**`reportEventCompleted(eventId)`:**

1. Bot o'chiq yoki test rejimi bo'lsa, `false` qaytaradi.
2. To'y quyidagi shartlarga mos bo'lishi kerak: `deletedAt: null`, `status: COMPLETED`,
   `archivedNotifiedAt: null`. Mos kelmasa, `false`.
3. Hisob hisoblanadi. Super adminlar olinadi. Hech kim ulanmagan bo'lsa `false`
   qaytariladi (keyinroq yoziladi).
4. Har bir super adminga yuboriladi:
   ```
   🧾 Yakunlangan to'y — № 12 Anvar va Nodira
   📅 05.11.2026 · 300 mehmon
   ———
   Kelishilgan summa: 45 000 000 so'm
   Olingan pul: 45 000 000 so'm
   Qarzdorlik: …            ← faqat qarz > 0 bo'lsa
   Xarajatlar: 18 300 000 so'm
   Qolgan (foyda): 26 700 000 so'm
   ```
5. **Kamida bittasiga yetib borgandan keyingina** `archivedNotifiedAt = now()` yoziladi.
6. Har qanday xato `warn` log bo'ladi va `false` qaytariladi.
   Qayta ochilgan (reopen) to'y belgisi saqlangani uchun qayta yozilmaydi.

**Avtomatik to'ldirish (`backfillArchive`):** qo'lda buyruq yo'q.

- Ikki holatda chaqiriladi: (a) bot ishga tushganda; (b) super admin botga endigina ulanganda.
- `COMPLETED` va `archivedNotifiedAt = null` to'ylar `startAt` bo'yicha **eskisidan
  yangisiga** qarab olinadi.
- Har biri uchun `reportEventCompleted` chaqiriladi. Yuborilgandan keyin **1200 ms**
  pauza qilinadi (Telegram tezlik chegarasi uchun).
- Natija log yoziladi.
- Cheklov: ikkinchi super admin keyinroq ulansa, eski to'ylarni olmaydi. Ular
  allaqachon belgilangan.

**`/arxiv` buyrug'i** (`finance:read`):

- Hamma yakunlangan to'ylar (yangisidan eskisiga) va umumiy yig'indi olinadi.
- Matn:
  - `🗂 To'ylar arxivi · N ta yakunlangan to'y`;
  - oxirgi 12 tasi `• 05.11.2026 №12 Anvar va Nodira — 26 700 000 so'm`;
  - qolgani `… va yana N ta`;
  - jami olingan, jami xarajat, jami qolgan.
- Keyin PDF yuboriladi (`sendDocument`, nomi `toylar-arxivi-YYYY-MM-DD.pdf`):
  - landshaft A4 jadval;
  - ustunlar: №, Sana, To'y, Mehmon, Kelishilgan, Olingan, Xarajat, Qolgan;
  - oxirida jami qatori;
  - sarlavhada yaratilgan vaqt.
- PDF yuborilmasa faqat log yoziladi.
- Arxiv bo'sh bo'lsa `archiveEmpty` matni chiqadi.

---

## 11. Mini App (Telegram ichida sayt)

**Backend: `POST /auth/telegram {initData}`** (public, rate limit 10 so'rov / 60 s):

1. initData Telegram hujjatidagi usulda tekshiriladi:
   - `hash` 64 ta hex belgi bo'lishi kerak; u parametrlardan olib tashlanadi;
   - `auth_date` **24 soatdan eski** bo'lmasligi kerak;
   - qolgan juftliklar kalit bo'yicha saralanadi va `key=value` qatorlari `\n` bilan
     birlashtiriladi;
   - `secret = HMAC_SHA256(key="WebAppData", data=botToken)`;
   - `expected = HMAC_SHA256(key=secret, data=checkString)`;
   - `timingSafeEqual` bilan solishtiriladi;
   - `user.id` JSON'dan olinadi.
2. Shu `telegramChatId` ga ulangan **faol** foydalanuvchi qidiriladi:
   - imzo noto'g'ri bo'lsa `401 TELEGRAM_AUTH_INVALID`;
   - foydalanuvchi topilmasa `401 TELEGRAM_NOT_LINKED`.
3. Oddiy login kabi sessiya ochiladi: refresh cookie, CSRF token, audit `auth.telegram_login`.

**Frontend:**

- **`/tg?next=/kitchen` sahifasi:**
  - `https://telegram.org/js/telegram-web-app.js` dinamik yuklanadi;
  - `initData` bo'lmasa "Telegram'dan tashqarida" xatosi chiqadi;
  - bo'lsa: `ready()`, `expand()`, `disableVerticalSwipes()` chaqiriladi va
    sessionStorage'ga Mini App belgisi qo'yiladi;
  - birinchi ochilishda ilova tili Telegram tiliga moslanadi (foydalanuvchi o'zi tanlamagan bo'lsa);
  - login qilinadi, keyin `next` ga o'tiladi;
  - `next` faqat `/` bilan boshlanadigan va `//` bilan boshlanmaydigan ichki yo'l bo'lishi
    mumkin (open redirect himoyasi).
  - Xatolar: `notLinked` bo'lsa "avval Profil'dan ulang", boshqa xatoda "kirib bo'lmadi".
    Ikkalasida ham "Login sahifasi" tugmasi bor.
- **AppBridge** (har sahifada ishlaydi):
  - login bo'lganda va til o'zgarganda `PATCH /telegram/language` chaqiriladi;
  - Mini App ichida Telegram sarlavha va fon rangi sahifa foniga moslanadi;
  - Telegram **BackButton** ildiz sahifalarda (`/`, `/tg`, `/events`, `/shopping`,
    `/kitchen`) yashiriladi, qolganlarida `navigate(-1)` qiladi.
- **Fayl yuklash:** Telegram WebView faylni yuklab ololmaydi. Mini App ichida PDF
  (masalan, bozorlik ro'yxati) `POST /shopping/lists/:id/pdf/telegram?lang=` orqali
  foydalanuvchining bot chatiga `sendDocument` bilan yuboriladi.
  `sendDocumentToUser(userId, file, caption)` javobi:
  - yuborilsa `{sent:true}`;
  - bot o'chiq yoki chat ulanmagan bo'lsa `false`, frontend oddiy yuklashga qaytadi.
- **Profil → Telegram kartasi:**
  - holat, "Telegram'ni ulash" tugmasi (havolani yangi oynada ochadi), "Uzish";
  - bot sozlanmagan bo'lsa tushuntirish matni.

---

## 12. Alohida xato-xabarchi bot (ixtiyoriy, tavsiya etiladi)

Asosiy botdan **mustaqil**: o'z tokeni bor, `ERROR_ALERT_CHAT_ID` ga yozadi.
Faqat token va chat id ikkalasi ham berilsa ishlaydi, test rejimida o'chiq.

- **Backend 5xx xatolari:** global exception filter `report(exception, {method, path,
requestId, status, userId})` ni chaqiradi.
- **Frontend xatolari:** `POST /client-errors` ga `{message, stack, url, userAgent}`
  yuboriladi, u `reportClient()` ni chaqiradi.
- **Qatlamni aniqlash:**
  - Prisma xatosi yoki `P\d{4}` kodi bo'lsa `🖥 SERVER — ma'lumotlar bazasi`;
  - Redis xatosi: SERVER — Redis;
  - S3 yoki MinIO xatosi: SERVER — fayl ombori;
  - `ECONNREFUSED`, `ETIMEDOUT` va shunga o'xshash kodlar: SERVER — tashqi xizmat;
  - qolgani `⚙️ BACKEND — dastur kodi`;
  - frontend xatosi `📱 FRONTEND`.
- **Odam tilidagi izoh:** URL'ning birinchi bo'lagi va HTTP metodidan quriladi. Masalan,
  `POST /api/v1/events/...` uchun "Bron saqlashda xatolik yuz berdi".
- **Xabar tarkibi:**
  - muhit, vaqt (TZ), user id, request id;
  - qisqa stack: 6 qatorgacha, `node_modules` siz, uy papkasi yo'li qisqartirilgan;
  - frontend uchun brauzer va OS;
  - umumiy uzunlik 3500 belgigacha.
- **Spamga qarshi:**
  - bir xil imzoli xato 60 soniyada bir marta yuboriladi;
  - frontend xatolari uchun umumiy minimal oraliq 8 soniya;
  - kesh 200 yozuvdan oshsa tozalanadi.
- Yuborish fire-and-forget, 10 soniya timeout. Javob hech qachon bloklanmaydi.

---

## 13. Formatlash

- **Pul:** butun songa yaxlitlanadi, minglar bo'sh joy bilan ajratiladi. Uz: `45 000 000 so'm`,
  ru: `45 000 000 сум`.
- **Sana (matnda):** uz `5-noyabr`, ru `5 ноября`.
- **Qisqa sana:** `05.11.2026`.
- **Oy sarlavhasi:** uz `noyabr 2026`, ru `Ноябрь 2026`.
- **Vaqt:** `HH:mm` (24 soatlik), TZ bo'yicha.
- **Miqdor:** o'nli vergul bilan va birlik nomi bilan, masalan `2,5 kg`.
- **To'y yorlig'i:** `№ <raqam> <nom yoki mijoz ismi>`.
- **Mehmon:** uz `300 mehmon`, ru `гостей: 300`.
- **Ro'yxat chegaralari:**
  - bozorlik mahsulotlari 40 tagacha;
  - eslatma qatorlari 10 tagacha;
  - `/toylar` 10 tagacha;
  - `/ombor` 30 tagacha;
  - `/arxiv` matni 12 tagacha;
  - qolganiga `… va yana N ta`.

Barcha matnlar bitta `BOT_TEXT = { uz, ru }` lug'atida turadi. `ru` ning turi `uz` ning
turi bilan bir xil (`typeof uz`), shunda kalit yetishmasa kompilyatsiya xato beradi.

---

## 14. Xavfsizlik

- Ulash tokeni:
  - Redis'da faqat **hash** ko'rinishida saqlanadi;
  - bir martalik (`GETDEL`);
  - 15 daqiqa amal qiladi;
  - faqat faol foydalanuvchi uchun ishlaydi.
- Bir chat faqat bitta hisobga ulanadi (`@unique`). Yangi ulanishda eski bog'lanish uziladi.
- Mini App: HMAC imzo tekshiriladi, solishtirish `timingSafeEqual` bilan, initData 24 soatgacha amal qiladi,
  rate limit bor, `next` ichki yo'l.
- Buyruqlarga ruxsat **har safar bazadan** (rol va ruxsatlar) tekshiriladi, keshdan emas.
- Pul ma'lumoti (arxiv, ombor qiymati, xarid narxlari) faqat super adminlarga yoki
  `finance:read` egalariga boradi.
- Tokenlar `.env` da saqlanadi va hech qachon gitga commit qilinmaydi. Chatda ko'rsatilgan token
  prod'dan oldin BotFather'da almashtiriladi.

---

## 15. Qabul mezonlari (testlar)

E2e testlarda soxta `TelegramApi` ishlatiladi va `handleMessage()` to'g'ridan-to'g'ri chaqiriladi.

- [ ] Token bo'sh bo'lsa: hech qanday chaqiruv yo'q, API normal ishlaydi.
- [ ] `/start <token>` hisobni ulaydi. Shu token ikkinchi marta ishlatilsa `linkExpired`.
- [ ] Bitta chat ikkinchi hisobga ulansa, birinchisi uziladi.
- [ ] Har rol faqat o'ziga ruxsat berilgan buyruqlarni ko'radi va ishlata oladi.
- [ ] Ro'yxat yuborilganda super adminga xabar boradi. Tahrir qilinganda yangi xabar
      emas, o'sha xabar tahrirlanadi.
- [ ] Tasdiqlanganda xaridchiga xabar boradi. Xariddan keyin super adminga narxli hisobot boradi.
- [ ] Ombordan olinganda super adminga xabar, qaytarilganda o'sha xabarga reply boradi.
- [ ] Ertaga to'y bor va bozorlik yozilmagan: oshpaz eslatma oladi. Yozilgan bo'lsa olmaydi.
- [ ] To'y `COMPLETED` bo'lganda yakuniy hisob bir marta yuboriladi.
      Server qayta ishga tushganda dublikat chiqmaydi.
- [ ] `/arxiv` matn va PDF yuboradi. Arxiv bo'sh bo'lsa `archiveEmpty`.
- [ ] Mini App: to'g'ri imzo bilan kiradi. Buzilgan yoki eski imzo, ulanmagan chat
      bo'lsa 401.
- [ ] Telegram API xato bersa ham asosiy so'rovlar (ro'yxat saqlash, to'yni yopish)
      muvaffaqiyatli tugaydi.
- [ ] uz va ru lug'atlarida kalitlar bir xil.

---

## 16. Prod'ga chiqarish

1. Migratsiyani ishga tushiring (masalan, `pnpm db:deploy`).
2. Env sozlang: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEB_URL` (https bo'lishi shart, aks holda
   Mini App ishlamaydi), `TELEGRAM_REMINDER_TIMES`, `TZ`, `ERROR_ALERT_BOT_TOKEN`,
   `ERROR_ALERT_CHAT_ID`.
3. API bitta nusxada ishlasin (long polling). Ikki replika bo'lsa 409 Conflict chiqadi.
4. Super admin Profil sahifasidan botni ulasin. Ulanishi bilan eski yopilgan to'ylar
   avtomatik ravishda arxivga yoziladi.
