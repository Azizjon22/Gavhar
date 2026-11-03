import { EventType, PaymentKind, PaymentMethod, Prisma } from '@prisma/client';
import { Content, TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import { Lang } from '@/common/utils/lang.util';
import type { EventDetail } from '../events.service';

const TIME_ZONE = 'Asia/Tashkent';
const EMERALD = '#0F4C3A';
const GOLD = '#B8862F';
const MUTED = '#5D6F68';

/** Hujjat matnlari: foydalanuvchi interfeysi qaysi tilda bo'lsa, hujjat ham shu tilda. */
const uz = {
  venue: '«Gavhar» to‘yxonasi',
  tagline: 'To‘yxona va studio',
  som: 'so‘m',
  eventTypes: {
    WEDDING: 'To‘y',
    NIKOH: 'Nikoh',
    OSH: 'Nahor oshi',
    SUNNAT: 'Sunnat to‘yi',
    BIRTHDAY: 'Tug‘ilgan kun',
    ANNIVERSARY: 'Yubiley',
    CORPORATE: 'Korporativ tadbir',
    OTHER: 'Tadbir',
  } as Record<EventType, string>,
  paymentKinds: { PAYMENT: 'To‘lov', REFUND: 'Qaytarildi' } as Record<PaymentKind, string>,
  paymentMethods: { CASH: 'Naqd', CARD: 'Karta', TRANSFER: 'O‘tkazma' } as Record<
    PaymentMethod,
    string
  >,
  onBehalf: 'To‘yxona nomidan',
  client: 'Mijoz',
  contractTitle: (number: number) => `Shartnoma № ${number}`,
  packagePrice: 'Paket narxi',
  menuPackage: 'Menyu paketi',
  extras: 'Qo‘shimcha xizmatlar',
  total: 'Jami',
  paid: 'To‘langan',
  debt: 'Qoldiq',
  tashkentTime: 'Toshkent vaqti',
  firstParty: 'bir tomondan va ',
  secondParty: (phone: string) =>
    ` (tel. ${phone}) ikkinchi tomondan quyidagi tadbirni o‘tkazish haqida kelishdilar.`,
  event: 'Tadbir',
  eventType: 'Tadbir turi',
  hall: 'Zal',
  start: 'Boshlanishi',
  end: 'Tugashi',
  guests: 'Mehmonlar soni',
  guestsCount: (count: number) => `${count} kishi`,
  settlement: 'Hisob-kitob',
  payments: 'To‘lovlar',
  date: 'Sana',
  kind: 'Turi',
  method: 'Usul',
  amount: 'Summa',
  note: 'Izoh',
  receiptDocTitle: (number: number) => `Kvitansiya · shartnoma № ${number}`,
  receiptTitle: 'To‘lov kvitansiyasi',
  contract: 'Shartnoma',
  paymentKind: 'To‘lov turi',
  paymentMethod: 'To‘lov usuli',
  refunded: 'Qaytarilgan summa',
  received: 'Qabul qilingan summa',
  contractSum: 'Shartnoma summasi',
  totalPaid: 'Jami to‘langan',
};

const ru: typeof uz = {
  venue: 'Тойхона «Gavhar»',
  tagline: 'Тойхона и студия',
  som: 'сум',
  eventTypes: {
    WEDDING: 'Свадьба',
    NIKOH: 'Никох',
    OSH: 'Утренний плов',
    SUNNAT: 'Суннат-той',
    BIRTHDAY: 'День рождения',
    ANNIVERSARY: 'Юбилей',
    CORPORATE: 'Корпоратив',
    OTHER: 'Мероприятие',
  },
  paymentKinds: { PAYMENT: 'Оплата', REFUND: 'Возврат' },
  paymentMethods: { CASH: 'Наличные', CARD: 'Карта', TRANSFER: 'Перевод' },
  onBehalf: 'От имени тойханы',
  client: 'Клиент',
  contractTitle: (number) => `Договор № ${number}`,
  packagePrice: 'Цена пакета',
  menuPackage: 'Пакет меню',
  extras: 'Дополнительные услуги',
  total: 'Итого',
  paid: 'Оплачено',
  debt: 'Остаток',
  tashkentTime: 'время Ташкента',
  firstParty: 'с одной стороны и ',
  secondParty: (phone) =>
    ` (тел. ${phone}) с другой стороны договорились о проведении следующего мероприятия.`,
  event: 'Мероприятие',
  eventType: 'Тип мероприятия',
  hall: 'Зал',
  start: 'Начало',
  end: 'Окончание',
  guests: 'Количество гостей',
  guestsCount: (count) => `${count} чел.`,
  settlement: 'Расчёт',
  payments: 'Платежи',
  date: 'Дата',
  kind: 'Тип',
  method: 'Способ',
  amount: 'Сумма',
  note: 'Примечание',
  receiptDocTitle: (number) => `Квитанция · договор № ${number}`,
  receiptTitle: 'Квитанция об оплате',
  contract: 'Договор',
  paymentKind: 'Тип платежа',
  paymentMethod: 'Способ оплаты',
  refunded: 'Возвращённая сумма',
  received: 'Принятая сумма',
  contractSum: 'Сумма договора',
  totalPaid: 'Всего оплачено',
};

const DOCUMENT_TEXT: Record<Lang, typeof uz> = { uz, ru };

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

const formatDate = (value: Date): string => dateFormat.format(value);
const formatDateTime = (value: Date): string =>
  `${dateFormat.format(value)} ${timeFormat.format(value)}`;

/** 69000000.00 → "69 000 000"; tiyin bo'lsa "1 234.50". */
export const formatSum = (value: Prisma.Decimal): string => {
  const [integer = '0', fraction = ''] = value.toFixed(2).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return fraction === '00' ? grouped : `${grouped}.${fraction}`;
};
const sumIn = (lang: Lang, value: Prisma.Decimal): string =>
  `${formatSum(value)} ${DOCUMENT_TEXT[lang].som}`;

export const formatPhone = (phone: string): string =>
  /^\+998\d{9}$/.test(phone)
    ? `+998 ${phone.slice(4, 6)} ${phone.slice(6, 9)} ${phone.slice(9, 11)} ${phone.slice(11)}`
    : phone;

const header = (title: string, subtitle: string, lang: Lang = 'uz'): Content => ({
  columns: [
    [
      { text: DOCUMENT_TEXT[lang].venue, fontSize: 18, bold: true, color: EMERALD },
      {
        text: DOCUMENT_TEXT[lang].tagline,
        fontSize: 9,
        color: GOLD,
        characterSpacing: 1.5,
        margin: [0, 2, 0, 0],
      },
    ],
    [
      { text: title, fontSize: 14, bold: true, alignment: 'right' },
      { text: subtitle, color: MUTED, alignment: 'right', margin: [0, 3, 0, 0] },
    ],
  ],
  margin: [0, 0, 0, 14],
});

// Har chaqiruvda YANGI obyekt qaytaradi. pdfmake render paytida content-node'larga
// `_minHeight` kabi maydonlarni yozadi — bitta obyektni renderlar orasida ulashsa, bu
// qiymat to'planib, canvas balandligi sahifadan oshib ketadi va ~9-renderdan keyin
// butun PDF chiqishi «otherArray.forEach is not a function» bilan buziladi.
const rule = (): Content => ({
  canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: GOLD }],
  margin: [0, 0, 0, 14],
});

const row = (label: string, value: string): TableCell[] => [
  { text: label, color: MUTED },
  { text: value, bold: true },
];

const amountRow = (label: string, value: string, strong = false): TableCell[] => [
  { text: label, bold: strong, fontSize: strong ? 11 : 10 },
  { text: value, bold: strong, fontSize: strong ? 11 : 10, alignment: 'right' },
];

const section = (title: string): Content => ({
  text: title.toUpperCase(),
  fontSize: 9,
  bold: true,
  color: EMERALD,
  characterSpacing: 1,
  margin: [0, 14, 0, 6],
});

const signatures = (lang: Lang): Content => ({
  columns: [
    {
      stack: [
        { text: DOCUMENT_TEXT[lang].onBehalf, color: MUTED },
        { text: '\n\n_______________________' },
      ],
    },
    {
      stack: [
        { text: DOCUMENT_TEXT[lang].client, color: MUTED, alignment: 'right' },
        { text: '\n\n_______________________', alignment: 'right' },
      ],
    },
  ],
  margin: [0, 36, 0, 0],
});

const base = (content: Content[], title: string, lang: Lang = 'uz'): TDocumentDefinitions => ({
  info: { title, author: DOCUMENT_TEXT[lang].venue },
  pageSize: 'A4',
  pageMargins: [40, 44, 40, 48],
  content,
  footer: (currentPage, pageCount) => ({
    text: `${title} · ${currentPage}/${pageCount}`,
    alignment: 'center',
    color: MUTED,
    fontSize: 8,
    margin: [0, 16, 0, 0],
  }),
});

/** Bron shartnomasi: tomonlar, tadbir tafsilotlari, hisob-kitob va to'lovlar. */
export function buildContract(event: EventDetail, lang: Lang = 'uz'): TDocumentDefinitions {
  const text = DOCUMENT_TEXT[lang];
  const sum = (value: Prisma.Decimal) => sumIn(lang, value);
  const title = text.contractTitle(event.number);
  const debt = event.totalAmount.sub(event.paidAmount);
  const extrasAmount = event.extras.reduce(
    (total, line) => total.add(line.price),
    new Prisma.Decimal(0),
  );

  const priceRows: TableCell[][] = [
    amountRow(
      event.menuPackageName ? `${text.menuPackage}: ${event.menuPackageName}` : text.packagePrice,
      sum(event.packageAmount),
    ),
    ...event.extras.map((line) => amountRow(line.name, sum(line.price))),
    ...(event.extras.length > 0 ? [amountRow(text.extras, sum(extrasAmount))] : []),
    amountRow(text.total, sum(event.totalAmount), true),
    amountRow(text.paid, sum(event.paidAmount)),
    amountRow(text.debt, sum(debt.isNegative() ? debt.mul(0) : debt), true),
  ];

  const content: Content[] = [
    header(title, `${formatDate(event.createdAt)} · ${text.tashkentTime}`, lang),
    rule(),
    {
      text: [
        { text: `${text.venue} `, bold: true },
        text.firstParty,
        { text: event.client.fullName, bold: true },
        text.secondParty(formatPhone(event.client.phone)),
      ],
      lineHeight: 1.35,
    },
    section(text.event),
    {
      table: {
        widths: [140, '*'],
        body: [
          row(
            text.eventType,
            event.title
              ? `${text.eventTypes[event.type]} — ${event.title}`
              : text.eventTypes[event.type],
          ),
          row(text.hall, event.hall.name),
          ...(event.menuPackageName ? [row(text.menuPackage, event.menuPackageName)] : []),
          row(text.start, formatDateTime(event.startAt)),
          row(text.end, formatDateTime(event.endAt)),
          row(text.guests, text.guestsCount(event.guestCount)),
        ],
      },
      layout: 'lightHorizontalLines',
    },
    section(text.settlement),
    { table: { widths: ['*', 130], body: priceRows }, layout: 'lightHorizontalLines' },
  ];

  if (event.payments.length > 0) {
    content.push(section(text.payments), {
      table: {
        headerRows: 1,
        widths: [90, 80, 70, '*'],
        body: [
          [
            { text: text.date, color: MUTED },
            { text: text.kind, color: MUTED },
            { text: text.method, color: MUTED },
            { text: text.amount, color: MUTED, alignment: 'right' },
          ] satisfies TableCell[],
          ...event.payments.map((payment): TableCell[] => [
            formatDate(payment.paidAt),
            text.paymentKinds[payment.kind],
            text.paymentMethods[payment.method],
            {
              text:
                payment.kind === PaymentKind.REFUND
                  ? `− ${sum(payment.amount)}`
                  : sum(payment.amount),
              alignment: 'right',
            },
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
    });
  }

  if (event.note) content.push(section(text.note), { text: event.note, lineHeight: 1.35 });
  content.push(signatures(lang));

  return base(content, title, lang);
}

/** Bitta to'lov uchun kvitansiya. */
export function buildReceipt(
  event: EventDetail,
  payment: EventDetail['payments'][number],
  lang: Lang = 'uz',
): TDocumentDefinitions {
  const text = DOCUMENT_TEXT[lang];
  const sum = (value: Prisma.Decimal) => sumIn(lang, value);
  const title = text.receiptDocTitle(event.number);
  const debt = event.totalAmount.sub(event.paidAmount);

  return base(
    [
      header(text.receiptTitle, formatDateTime(payment.paidAt), lang),
      rule(),
      {
        table: {
          widths: [140, '*'],
          body: [
            row(text.contract, `№ ${event.number}`),
            row(text.client, `${event.client.fullName}, ${formatPhone(event.client.phone)}`),
            row(
              text.event,
              `${text.eventTypes[event.type]}, ${event.hall.name}, ${formatDateTime(event.startAt)}`,
            ),
            row(text.paymentKind, text.paymentKinds[payment.kind]),
            row(text.paymentMethod, text.paymentMethods[payment.method]),
            ...(payment.note ? [row(text.note, payment.note)] : []),
          ],
        },
        layout: 'lightHorizontalLines',
      },
      {
        table: {
          widths: ['*', 160],
          body: [
            amountRow(
              payment.kind === PaymentKind.REFUND ? text.refunded : text.received,
              sum(payment.amount),
              true,
            ),
            amountRow(text.contractSum, sum(event.totalAmount)),
            amountRow(text.totalPaid, sum(event.paidAmount)),
            amountRow(text.debt, sum(debt.isNegative() ? debt.mul(0) : debt)),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 18, 0, 0],
      },
      signatures(lang),
    ],
    title,
    lang,
  );
}

// Boshqa hujjatlar (masalan bozorlik ro'yxati) ham shu ko'rinishda chiqadi.
export {
  base as documentBase,
  formatDate as formatDocumentDate,
  header as documentHeader,
  rule as documentRule,
  section as documentSection,
};
