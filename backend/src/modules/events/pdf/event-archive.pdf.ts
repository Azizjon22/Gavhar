import { Content, TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import { Lang } from '@/common/utils/lang.util';
import type { EventAccounting, LedgerTotals } from '@/modules/dashboard/event-accounting';
import { documentHeader, documentRule, formatDocumentDate, formatSum } from './event-documents';

const MUTED = '#5D6F68';

const uz = {
  title: "To'ylar arxivi — hisob-kitob",
  subtitle: (count: number, generated: string) => `${count} ta yakunlangan to'y · ${generated}`,
  number: '№',
  date: 'Sana',
  event: "To'y",
  guests: 'Mehmon',
  agreed: 'Kelishilgan',
  collected: 'Olingan',
  expenses: 'Xarajat',
  profit: 'Qolgan',
  total: 'Jami',
  empty: "Hozircha yakunlangan to'y yo'q.",
};

const ru: typeof uz = {
  title: 'Архив свадеб — расчёт',
  subtitle: (count, generated) => `Завершённых свадеб: ${count} · ${generated}`,
  number: '№',
  date: 'Дата',
  event: 'Свадьба',
  guests: 'Гостей',
  agreed: 'Договор',
  collected: 'Получено',
  expenses: 'Расходы',
  profit: 'Остаток',
  total: 'Итого',
  empty: 'Пока нет завершённых свадеб.',
};

const TEXT: Record<Lang, typeof uz> = { uz, ru };

/** Barcha yakunlangan to'ylar — bitta jadval: sana, pul kirim/chiqim va qolgan foyda. */
export function buildEventArchive(
  data: { rows: EventAccounting[]; totals: LedgerTotals; generatedAt: string },
  lang: Lang = 'uz',
): TDocumentDefinitions {
  const text = TEXT[lang];

  const head: TableCell[] = [
    { text: text.number, bold: true },
    { text: text.date, bold: true },
    { text: text.event, bold: true },
    { text: text.guests, bold: true, alignment: 'right' },
    { text: text.agreed, bold: true, alignment: 'right' },
    { text: text.collected, bold: true, alignment: 'right' },
    { text: text.expenses, bold: true, alignment: 'right' },
    { text: text.profit, bold: true, alignment: 'right' },
  ];
  const body: TableCell[][] = data.rows.map((row) => [
    { text: String(row.number), color: MUTED },
    { text: formatDocumentDate(row.startAt) },
    { text: row.name },
    { text: String(row.guestCount), alignment: 'right' },
    { text: formatSum(row.agreed), alignment: 'right' },
    { text: formatSum(row.collected), alignment: 'right' },
    { text: formatSum(row.expenses), alignment: 'right' },
    { text: formatSum(row.profit), alignment: 'right', bold: true },
  ]);
  const totalsRow: TableCell[] = [
    { text: text.total, bold: true, fontSize: 11, colSpan: 4 },
    {},
    {},
    {},
    { text: formatSum(data.totals.agreed), alignment: 'right', bold: true, fontSize: 11 },
    { text: formatSum(data.totals.collected), alignment: 'right', bold: true, fontSize: 11 },
    { text: formatSum(data.totals.expenses), alignment: 'right', bold: true, fontSize: 11 },
    { text: formatSum(data.totals.profit), alignment: 'right', bold: true, fontSize: 11 },
  ];

  const content: Content[] = [
    documentHeader(text.title, text.subtitle(data.totals.count, data.generatedAt), lang),
    documentRule(),
    data.rows.length === 0
      ? { text: text.empty, color: MUTED, margin: [0, 20, 0, 0] }
      : {
          table: {
            headerRows: 1,
            widths: [22, 64, '*', 44, 92, 92, 92, 92],
            body: [head, ...body, totalsRow],
          },
          layout: 'lightHorizontalLines',
        },
  ];

  return {
    info: { title: text.title, author: '«Gavhar»' },
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 44, 40, 48],
    content,
    footer: (currentPage, pageCount) => ({
      text: `${text.title} · ${currentPage}/${pageCount}`,
      alignment: 'center',
      color: MUTED,
      fontSize: 8,
      margin: [0, 16, 0, 0],
    }),
  };
}
