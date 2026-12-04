import { Prisma, WarehouseUnit } from '@prisma/client';
import { Lang } from '@/common/utils/lang.util';
import { quantityString, unitLabel } from '@/common/utils/quantity.util';

const MONTHS: Record<Lang, string[]> = {
  uz: [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ],
  ru: [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ],
};

const MONTH_TITLES_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

export const dayText = (lang: Lang, month: number, day: number): string =>
  lang === 'ru' ? `${day} ${MONTHS.ru[month - 1]}` : `${day}-${MONTHS.uz[month - 1]}`;

export const monthTitle = (lang: Lang, month: number, year: string): string =>
  `${lang === 'ru' ? MONTH_TITLES_RU[month - 1] : MONTHS.uz[month - 1]} ${year}`;

export const fmtSom = (lang: Lang, value: Prisma.Decimal | number | null | undefined): string =>
  `${Math.round(Number(value ?? 0))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${lang === 'ru' ? 'сум' : "so'm"}`;

export const fmtQuantity = (lang: Lang, value: Prisma.Decimal, unit: WarehouseUnit): string =>
  `${quantityString(value).replace('.', ',')} ${unitLabel(unit, lang)}`;

const uz = {
  alreadyLinked: (name: string) => `${name}, siz ulangansiz.`,
  welcome:
    "Assalomu alaykum! Bu — Gavhar to'yxonasining ichki boti.\n\n" +
    "Ulash uchun Gavhar tizimiga kiring → Profil → «Telegram'ni ulash» tugmasini bosing.",
  linkFirst: 'Avval Gavhar tizimidagi Profil sahifasidan botni ulang.',
  unlinked: 'Bot hisobingizdan uzildi. Qayta ulash — Profil sahifasidan.',
  unlinkedFromProfile:
    'Bot hisobingizdan uzildi. Qayta ulash uchun Gavhar tizimidagi Profil sahifasiga kiring.',
  denied: 'Bu buyruq sizga ochiq emas.',
  deniedStock: 'Bu buyruq faqat omborga ruxsati borlar uchun.',
  deniedFinance: 'Bu buyruq faqat moliyaga ruxsati borlar uchun.',
  linkExpired: 'Havola eskirgan yoki allaqachon ishlatilgan. Profil sahifasidan yangisini oling.',
  linkedNow: (name: string) => `✅ ${name}, bot hisobingizga ulandi.`,
  commands: {
    toylar: "Yaqin kunlardagi to'ylar",
    tekshir: 'Eslatmalarni hozir tekshirish',
    ombor: 'Kam qolgan mahsulotlar',
    hisobot: 'Shu oy tushum va foyda',
    arxiv: "To'ylar arxivi (PDF)",
    chiqish: 'Botdan uzish',
  },
  cookApp: 'Oshpaz ilovasi',
  shoppingSection: "Bozorlik bo'limi",
  openShopping: 'Bozorlikni ochish',
  writeShopping: 'Bozorlik yozish',
  eventCard: "To'y kartasi",
  warehouse: 'Ombor',
  nothingPending: "Hozircha sizdan kutilayotgan ish yo'q. ✅",
  tomorrowEvent: (day: string, time: string) => `🛒 Ertaga to'y bor — ${day}, soat ${time}`,
  guests: (count: number) => `${count} mehmon`,
  dishes: (list: string) => `Taomlar: ${list}`,
  writeShoppingCall: "Shu to'y uchun bozorlik yozishingiz kerak.",
  generalShopping: 'Umumiy bozorlik',
  generalShoppingLong: 'Umumiy bozorlik (to‘yga bog‘lanmagan)',
  products: (count: number) => `${count} ta mahsulot`,
  listsUnseen: (count: number) => `📋 ${count} ta bozorlik ro'yxati hali ko'rilmagan:`,
  andMore: (count: number) => `… va yana ${count} ta`,
  listsToBuy: (count: number) => `🛍 ${count} ta ro'yxat xarid qilinishi kerak:`,
  noUpcoming: "Yaqin kunlarda rejadagi to'y yo'q.",
  pendingMark: ' (kutilmoqda)',
  upcomingTitle: "📅 Yaqin to'ylar:",
  noLowStock: "Omborda kam qolgan mahsulot yo'q. ✅",
  lowStockRow: (name: string, left: string, min: string) =>
    `• ${name} — ${left} qoldi (chegara: ${min})`,
  lowStockTitle: '📦 Kam qolgan mahsulotlar:',
  report: {
    events: (count: number) => `To'ylar: ${count} ta`,
    expected: 'Kutilayotgan tushum',
    collected: 'Olingan pul',
    outstanding: 'Qarzdorlik',
    expenses: 'Xarajatlar',
    profit: 'Sof foyda',
  },
  archiveTitle: "To'ylar arxivi",
  archiveCount: (count: number) => `${count} ta yakunlangan to'y`,
  archiveEmpty: "Hozircha yakunlangan to'y yo'q.",
  archiveAgreed: 'Kelishilgan summa',
  archiveProfit: 'Qolgan (foyda)',
  archiveCompletedTitle: "🧾 Yakunlangan to'y",
  author: (name: string) => `Yozgan: ${name}`,
  addedMark: " (qo'shildi)",
  cookMark: (quantity: string) => ` (oshpaz: ${quantity})`,
  listCancelled: "❌ Bozorlik ro'yxati bekor qilindi",
  listSent: "✅ Bozorlik ro'yxati adminga yuborildi",
  listNew: "🛒 Yangi bozorlik ro'yxati",
  listEdited: '✏️ Tahrirlangan',
  skipped: 'olinmadi',
  purchased: (by: string | null) => `💰 Bozorlik xarid qilindi${by ? ` (${by})` : ''}`,
  total: (sum: string) => `Jami: ${sum}`,
  confirmHint: 'Tasdiqlasangiz, summa xarajatlarga yoziladi.',
  listToBuy: '🛍 Yangi bozorlik — xarid qilish kerak',
  stockCostNone: 'Qiymati: omborda bu mahsulotlarga narx kiritilmagan',
  stockCost: (sum: string, unpriced: number) =>
    `Qiymati: ${sum}${unpriced > 0 ? ` (${unpriced} ta mahsulot narxsiz)` : ''}`,
  stockTaken: "📦 Ombordan to'yga olindi",
  takenBy: (name: string) => `Oldi: ${name}`,
  stockReturned: (name: string) => `↩️ Bu mahsulotlar omborga qaytarildi (${name}).`,
  leadTitle: "🌐 Saytdan yangi bron so'rovi",
  leadDate: (day: string) => `${day} (mo'ljal)`,
  openLeads: "So'rovlarni ochish",
};

type BotText = typeof uz;

const ru: BotText = {
  alreadyLinked: (name) => `${name}, вы уже подключены.`,
  welcome:
    'Здравствуйте! Это внутренний бот тойханы Gavhar.\n\n' +
    'Чтобы подключиться, войдите в систему Gavhar → Профиль → кнопка «Подключить Telegram».',
  linkFirst: 'Сначала подключите бота на странице «Профиль» в системе Gavhar.',
  unlinked: 'Бот отключён от вашего аккаунта. Подключить снова можно на странице «Профиль».',
  unlinkedFromProfile:
    'Бот отключён от вашего аккаунта. Чтобы подключить снова, откройте «Профиль» в системе Gavhar.',
  denied: 'Эта команда вам недоступна.',
  deniedStock: 'Эта команда доступна только тем, у кого есть доступ к складу.',
  deniedFinance: 'Эта команда доступна только тем, у кого есть доступ к финансам.',
  linkExpired: 'Ссылка устарела или уже использована. Получите новую на странице «Профиль».',
  linkedNow: (name) => `✅ ${name}, бот подключён к вашему аккаунту.`,
  commands: {
    toylar: 'Ближайшие свадьбы',
    tekshir: 'Проверить напоминания сейчас',
    ombor: 'Товары на исходе',
    hisobot: 'Выручка и прибыль за месяц',
    arxiv: 'Архив свадеб (PDF)',
    chiqish: 'Отключить бота',
  },
  cookApp: 'Приложение повара',
  shoppingSection: 'Раздел закупок',
  openShopping: 'Открыть закупки',
  writeShopping: 'Составить закупку',
  eventCard: 'Карточка свадьбы',
  warehouse: 'Склад',
  nothingPending: 'Пока от вас ничего не требуется. ✅',
  tomorrowEvent: (day, time) => `🛒 Завтра свадьба — ${day}, в ${time}`,
  guests: (count) => `гостей: ${count}`,
  dishes: (list) => `Блюда: ${list}`,
  writeShoppingCall: 'Нужно составить закупку для этой свадьбы.',
  generalShopping: 'Общая закупка',
  generalShoppingLong: 'Общая закупка (без привязки к свадьбе)',
  products: (count) => `товаров: ${count}`,
  listsUnseen: (count) => `📋 Списков закупок без просмотра: ${count}`,
  andMore: (count) => `… и ещё ${count}`,
  listsToBuy: (count) => `🛍 Списков к закупке: ${count}`,
  noUpcoming: 'В ближайшие дни свадеб нет.',
  pendingMark: ' (ожидает)',
  upcomingTitle: '📅 Ближайшие свадьбы:',
  noLowStock: 'Товаров на исходе нет. ✅',
  lowStockRow: (name, left, min) => `• ${name} — осталось ${left} (минимум: ${min})`,
  lowStockTitle: '📦 Товары на исходе:',
  report: {
    events: (count) => `Свадеб: ${count}`,
    expected: 'Ожидаемая выручка',
    collected: 'Получено',
    outstanding: 'Задолженность',
    expenses: 'Расходы',
    profit: 'Чистая прибыль',
  },
  archiveTitle: 'Архив свадеб',
  archiveCount: (count) => `Завершённых свадеб: ${count}`,
  archiveEmpty: 'Пока нет завершённых свадеб.',
  archiveAgreed: 'Сумма договора',
  archiveProfit: 'Остаток (прибыль)',
  archiveCompletedTitle: '🧾 Завершённая свадьба',
  author: (name) => `Составил: ${name}`,
  addedMark: ' (добавлено)',
  cookMark: (quantity) => ` (повар: ${quantity})`,
  listCancelled: '❌ Список закупки отменён',
  listSent: '✅ Список закупки отправлен админу',
  listNew: '🛒 Новый список закупки',
  listEdited: '✏️ Изменён',
  skipped: 'не куплено',
  purchased: (by) => `💰 Закупка выполнена${by ? ` (${by})` : ''}`,
  total: (sum) => `Итого: ${sum}`,
  confirmHint: 'После подтверждения сумма попадёт в расходы.',
  listToBuy: '🛍 Новая закупка — нужно купить',
  stockCostNone: 'Стоимость: на эти товары на складе не указана цена',
  stockCost: (sum, unpriced) =>
    `Стоимость: ${sum}${unpriced > 0 ? ` (без цены: ${unpriced})` : ''}`,
  stockTaken: '📦 Со склада взято на свадьбу',
  takenBy: (name) => `Взял: ${name}`,
  stockReturned: (name) => `↩️ Эти товары возвращены на склад (${name}).`,
  leadTitle: '🌐 Новая заявка на бронь с сайта',
  leadDate: (day) => `${day} (желаемая дата)`,
  openLeads: 'Открыть заявки',
};

export const BOT_TEXT: Record<Lang, BotText> = { uz, ru };
