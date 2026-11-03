import { TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import { Prisma } from '@prisma/client';
import { Lang } from '@/common/utils/lang.util';
import { quantityString, unitLabel } from '@/common/utils/quantity.util';
import {
  documentBase,
  documentHeader,
  documentRule,
  documentSection,
  formatDocumentDate,
  formatSum,
} from '@/modules/events/pdf/event-documents';
import { ShoppingListRecord } from '../shopping.service';

const uz = {
  statuses: {
    SUBMITTED: 'Yangi',
    REVIEWED: 'Ko‘rib chiqilmoqda',
    APPROVED: 'Xarid uchun',
    PURCHASED: 'Sotib olingan',
    CONFIRMED: 'Tasdiqlangan',
  } as Record<ShoppingListRecord['status'], string>,
  eventTitle: (number: number) => `Bozorlik — bron № ${number}`,
  generalTitle: 'Umumiy bozorlik',
  product: 'Mahsulot',
  quantity: 'Miqdor',
  price: 'Narxi, so‘m',
  skipped: 'olinmadi',
  total: 'Jami',
  event: 'Tadbir',
  date: 'Sana',
  hall: 'Zal',
  guests: 'Mehmonlar soni',
  guestsCount: (count: number) => `${count} kishi`,
  writtenOn: 'Yozilgan sana',
  cook: 'Oshpaz',
  purchasedBy: 'Xarid qildi',
  list: 'Ro‘yxat',
  note: 'Izoh',
};

const ru: typeof uz = {
  statuses: {
    SUBMITTED: 'Новый',
    REVIEWED: 'На проверке',
    APPROVED: 'К закупке',
    PURCHASED: 'Закуплен',
    CONFIRMED: 'Подтверждён',
  },
  eventTitle: (number) => `Закупка — бронь № ${number}`,
  generalTitle: 'Общая закупка',
  product: 'Товар',
  quantity: 'Количество',
  price: 'Цена, сум',
  skipped: 'не куплено',
  total: 'Итого',
  event: 'Мероприятие',
  date: 'Дата',
  hall: 'Зал',
  guests: 'Количество гостей',
  guestsCount: (count) => `${count} чел.`,
  writtenOn: 'Дата составления',
  cook: 'Повар',
  purchasedBy: 'Закупил',
  list: 'Список',
  note: 'Примечание',
};

const TEXT: Record<Lang, typeof uz> = { uz, ru };

/** Bozorlik ro'yxati: bozorga olib borish yoki hisobot uchun chop etiladigan varaq. */
export function buildShoppingList(
  list: ShoppingListRecord,
  lang: Lang = 'uz',
): TDocumentDefinitions {
  const text = TEXT[lang];
  const quantity = (value: Prisma.Decimal, unit: ShoppingListRecord['items'][number]['unit']) =>
    `${quantityString(value).replace('.', ',')} ${unitLabel(unit, lang)}`;
  const { event } = list;
  const title = event ? text.eventTitle(event.number) : text.generalTitle;
  const priced = list.items.some((item) => item.price || item.skipped);
  const total = list.items.reduce(
    (sum, item) => (item.skipped || !item.price ? sum : sum.add(item.price)),
    new Prisma.Decimal(0),
  );

  const head: TableCell[] = [
    { text: '№', bold: true },
    { text: text.product, bold: true },
    { text: text.quantity, bold: true, alignment: 'right' },
    { text: text.price, bold: true, alignment: 'right' },
  ];
  const rows: TableCell[][] = list.items.map((item, index) => [
    { text: String(index + 1), color: '#5D6F68' },
    {
      text: item.note
        ? [item.name, { text: `\n${item.note}`, fontSize: 8, color: '#5D6F68' }]
        : item.name,
      decoration: item.skipped ? 'lineThrough' : undefined,
    },
    { text: quantity(item.quantity, item.unit), alignment: 'right' },
    {
      text: item.skipped ? text.skipped : item.price ? formatSum(item.price) : '',
      alignment: 'right',
      color: item.skipped ? '#5D6F68' : undefined,
    },
  ]);
  if (priced) {
    rows.push([
      { text: '' },
      { text: text.total, bold: true, fontSize: 11 },
      { text: '' },
      { text: formatSum(total), bold: true, fontSize: 11, alignment: 'right' },
    ]);
  }

  const details: [string, string][] = [
    ...(event
      ? ([
          [text.event, event.title ?? event.client.fullName],
          [text.date, formatDocumentDate(event.startAt)],
          [text.hall, event.hall.name],
          [text.guests, text.guestsCount(event.guestCount)],
        ] as [string, string][])
      : ([[text.writtenOn, formatDocumentDate(list.createdAt)]] as [string, string][])),
    [text.cook, list.createdByName],
    ...(list.purchasedByName ? [[text.purchasedBy, list.purchasedByName] as [string, string]] : []),
  ];

  return documentBase(
    [
      documentHeader(title, text.statuses[list.status], lang),
      documentRule(),
      {
        table: {
          widths: [110, '*'],
          body: details.map(([label, value]): TableCell[] => [
            { text: label, color: '#5D6F68' },
            { text: value, bold: true },
          ]),
        },
        layout: 'noBorders',
      },
      documentSection(text.list),
      {
        table: { headerRows: 1, widths: [22, '*', 90, 110], body: [head, ...rows] },
        layout: 'lightHorizontalLines',
      },
      ...(list.note ? [documentSection(text.note), { text: list.note }] : []),
    ],
    title,
    lang,
  );
}
