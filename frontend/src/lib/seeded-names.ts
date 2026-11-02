import { useLocaleStore } from '@/stores/locale.store';

/**
 * Tizim bergan standart nomlar bazada o'zbekcha saqlanadi. Rus tilida ular shu lug'at
 * bo'yicha ko'rsatiladi; foydalanuvchi yozgan nomlar qanday bo'lsa, shunday qoladi.
 */
const RU_NAMES: Record<string, string> = {
  // Xarajat turlari.
  Bozorlik: 'Закупки',
  'Ombor mahsulotlari': 'Товары со склада',
  Kamerachi: 'Оператор',
  'San’atkor': 'Артист',
  Kortej: 'Кортеж',
  'Oshpazga to‘lov': 'Оплата повару',
  'Ofitsiantlarga to‘lov': 'Оплата официантам',
  'Zavzalga to‘lov': 'Оплата завзалу',
  Moyka: 'Мойка',
  'Ish haqi': 'Зарплата',
  'Kommunal to‘lovlar': 'Коммунальные платежи',
  'Idish-tovoq va jihozlar': 'Посуда и оборудование',
  'Ta’mirlash': 'Ремонт',
  Transport: 'Транспорт',
  Reklama: 'Реклама',
  Boshqa: 'Другое',
  // Oshpaz katalogi.
  Kartoshka: 'Картофель',
  Sabzi: 'Морковь',
  'Sariq sabzi': 'Жёлтая морковь',
  Piyoz: 'Лук',
  'Qizil piyoz': 'Красный лук',
  Sarimsoq: 'Чеснок',
  Pomidor: 'Помидоры',
  'Cherri pomidor': 'Помидоры черри',
  Bodring: 'Огурцы',
  Karam: 'Капуста',
  'Qizil karam': 'Красная капуста',
  'Bulg‘or qalampiri': 'Болгарский перец',
  'Achchiq qalampir': 'Острый перец',
  Baqlajon: 'Баклажаны',
  Qovoqcha: 'Кабачки',
  Lavlagi: 'Свёкла',
  Turp: 'Редька',
  Qovoq: 'Тыква',
  Gulkaram: 'Цветная капуста',
  Brokkoli: 'Брокколи',
  'Qo‘ziqorin': 'Грибы',
  'Makkajo‘xori': 'Кукуруза',
  Ukrop: 'Укроп',
  Kashnich: 'Кинза',
  Petrushka: 'Петрушка',
  'Ko‘k piyoz': 'Зелёный лук',
  Rayhon: 'Базилик',
  Yalpiz: 'Мята',
  'Aysberg salat': 'Салат айсберг',
  'Salat bargi': 'Листья салата',
  Ismaloq: 'Шпинат',
  Olma: 'Яблоки',
  Nok: 'Груши',
  Uzum: 'Виноград',
  Banan: 'Бананы',
  Apelsin: 'Апельсины',
  Mandarin: 'Мандарины',
  Limon: 'Лимоны',
  Anor: 'Гранаты',
  Kivi: 'Киви',
  Ananas: 'Ананасы',
  Tarvuz: 'Арбуз',
  Qovun: 'Дыня',
  Shaftoli: 'Персики',
  Qulupnay: 'Клубника',
  Xurmo: 'Хурма',
  'Mol go‘shti': 'Говядина',
  'Qo‘y go‘shti': 'Баранина',
  'Tovuq go‘shti': 'Курица',
  'Tovuq filesi': 'Куриное филе',
  Qiyma: 'Фарш',
  Baliq: 'Рыба',
  Kolbasa: 'Колбаса',
  Qazi: 'Казы',
  'Dumba yog‘i': 'Курдючный жир',
  Tuxum: 'Яйца',
  Sut: 'Молоко',
  Qaymoq: 'Каймак',
  Smetana: 'Сметана',
  Qatiq: 'Катык',
  Pishloq: 'Сыр',
  'Sariyog‘': 'Сливочное масло',
  Mayonez: 'Майонез',
  Guruch: 'Рис',
  Un: 'Мука',
  'No‘xat': 'Нут',
  Mosh: 'Маш',
  Loviya: 'Фасоль',
  Makaron: 'Макароны',
  Non: 'Хлеб',
  Grechka: 'Гречка',
  Shakar: 'Сахар',
  'Paxta yog‘i': 'Хлопковое масло',
  'Kungaboqar yog‘i': 'Подсолнечное масло',
  'Zaytun yog‘i': 'Оливковое масло',
  Zira: 'Зира',
  Tuz: 'Соль',
  'Qora murch': 'Чёрный перец',
  'Qizil qalampir': 'Красный перец',
  Kunjut: 'Кунжут',
  'Dafna bargi': 'Лавровый лист',
  Kurkuma: 'Куркума',
  Dolchin: 'Корица',
  'Ko‘k choy': 'Зелёный чай',
  'Qora choy': 'Чёрный чай',
  'Mineral suv': 'Минеральная вода',
  'Gazli ichimlik': 'Газированный напиток',
  Sharbat: 'Сок',
  'Yong‘oq': 'Грецкий орех',
  Bodom: 'Миндаль',
  Mayiz: 'Изюм',
  Asal: 'Мёд',
  Zaytun: 'Оливки',
  'Tomat pastasi': 'Томатная паста',
  Sirka: 'Уксус',
};

const RU_NOTES: [prefix: string, translated: string][] = [
  ['To‘yga olindi:', 'Взято на свадьбу:'],
  ['To‘ydan qaytarildi:', 'Возвращено со свадьбы:'],
  ['Boshlang‘ich qoldiq', 'Начальный остаток'],
  ['Ombordan olingan mahsulotlar', 'Товары со склада'],
];

const isRussian = (): boolean => useLocaleStore.getState().language === 'ru';

/** Standart nom joriy tilda; boshqa nom o'zgarishsiz qaytadi. */
export const seededName = (name: string): string => (isRussian() ? (RU_NAMES[name] ?? name) : name);

/** Qidiruv: ham asl nom, ham ko'rsatilgan tarjima bo'yicha topadi. */
export const matchesName = (name: string, needle: string): boolean =>
  name.toLowerCase().includes(needle) || seededName(name).toLowerCase().includes(needle);

/** Server yozgan izohlar (ombor harakatlari, to'y xarajati) joriy tilda. */
export function systemNote(note: string): string {
  if (!isRussian()) return note;
  for (const [prefix, translated] of RU_NOTES) {
    if (note.startsWith(prefix)) return translated + note.slice(prefix.length);
  }
  return note;
}
