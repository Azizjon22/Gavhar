import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Lang } from './api';

const uz = {
  nav: {
    about: 'Biz haqimizda',
    halls: 'Zallar',
    packages: 'Menyu',
    calendar: 'Bo‘sh kunlar',
    faq: 'Savollar',
    gallery: 'Galereya',
    booking: 'Bron',
    contact: 'Aloqa',
  },
  cta: {
    book: 'Sanani band qilish',
    call: 'Qo‘ng‘iroq qilish',
    packages: 'Menyuni ko‘rish',
    calendar: 'Bo‘sh sanalarni ko‘rish',
  },
  scroll: 'Pastga',
  about: { eyebrow: 'Biz haqimizda' },
  features: { eyebrow: 'Xizmatlar', title: 'To‘yingiz uchun hammasi bir joyda' },
  halls: {
    eyebrow: 'Zallarimiz',
    title: 'Har bir to‘yga mos zal',
    capacity: '{n} mehmongacha',
    request: 'Shu zalni so‘rash',
    prev: 'Oldingi rasm',
    next: 'Keyingi rasm',
  },
  calendar: {
    eyebrow: 'Bo‘sh sanalar',
    title: 'Sanangiz bo‘shmi? Hoziroq bilib oling',
    subtitle:
      'Bo‘sh kunni bosing — u bron formasiga yoziladi. Yakuniy tasdiqni menejerimiz telefon orqali beradi.',
    months: [
      'Yanvar',
      'Fevral',
      'Mart',
      'Aprel',
      'May',
      'Iyun',
      'Iyul',
      'Avgust',
      'Sentabr',
      'Oktabr',
      'Noyabr',
      'Dekabr',
    ],
    weekdays: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
    free: 'Bo‘sh',
    partial: 'Qisman band',
    busy: 'Band',
    prevMonth: 'Oldingi oy',
    nextMonth: 'Keyingi oy',
    weekends: 'Yaqin bo‘sh dam olish kunlari',
    hallsFree: '{n} ta zal bo‘sh',
    picked: 'Tanlangan sana',
    book: 'Shu sanaga so‘rov yuborish',
  },
  testimonials: {
    eyebrow: 'Mijozlar fikri',
    title: 'Baxtli kunini biz bilan o‘tkazganlar',
    prev: 'Oldingi',
    next: 'Keyingi',
  },
  steps: {
    eyebrow: 'Qanday bron qilinadi',
    title: 'To‘rt qadamda orzuingizdagi to‘y',
    items: [
      {
        title: 'So‘rov qoldiring',
        text: 'Formani to‘ldiring yoki qo‘ng‘iroq qiling — menejer bo‘sh sanalar va narxlarni aytadi.',
      },
      {
        title: 'Zalni ko‘ring',
        text: 'Kelib zalni o‘z ko‘zingiz bilan ko‘ring, menyu va bezakni birga tanlaymiz.',
      },
      {
        title: 'Sanani band qiling',
        text: 'Kelishuv va oldindan to‘lovdan so‘ng sana faqat siz uchun saqlanadi.',
      },
      {
        title: 'Bayramdan zavqlaning',
        text: 'To‘y kuni hammasini biz tashkil qilamiz — siz mehmonlarni kutib oling.',
      },
    ],
  },
  faq: { eyebrow: 'Savol-javob', title: 'Ko‘p beriladigan savollar' },
  packages: {
    eyebrow: 'Menyu paketlari',
    title: 'Dasturxoningizni tanlang',
    subtitle: 'Har bir paket — oshpazlarimiz tomonidan puxta tuzilgan to‘liq menyu.',
    guests: '{n} mehmon',
    full: 'To‘liq xizmat',
    food: 'Faqat taom',
    priceOnRequest: 'Narxi — qo‘ng‘iroq orqali',
    perEvent: 'to‘y uchun',
    perGuest: 'bir mehmon uchun',
    details: 'Tarkibini ko‘rish',
    choose: 'Shu paketni so‘rash',
    kinds: '{n} xil',
    empty: 'Paketlar tez orada qo‘shiladi.',
  },
  gallery: {
    eyebrow: 'Galereya',
    title: 'O‘tgan kechalarimizdan lavhalar',
    all: 'Hammasi',
    empty: 'Rasmlar tez orada qo‘shiladi.',
    close: 'Yopish',
    prev: 'Oldingi',
    next: 'Keyingi',
  },
  booking: {
    eyebrow: 'Bron',
    title: 'Sanangizni bugun band qiling',
    subtitle:
      'So‘rov qoldiring — menejerimiz tez orada qo‘ng‘iroq qilib, bo‘sh sanalar va narxlarni aytib beradi.',
    name: 'Ismingiz',
    phone: 'Telefon raqam',
    date: 'To‘y sanasi',
    guests: 'Mehmonlar soni',
    message: 'Qo‘shimcha istaklar',
    messagePlaceholder: 'Masalan: kechki to‘y, jonli musiqa…',
    submit: 'So‘rov yuborish',
    sending: 'Yuborilmoqda…',
    privacy: 'Ma’lumotlaringiz faqat siz bilan bog‘lanish uchun ishlatiladi.',
    successTitle: 'Rahmat! So‘rovingiz qabul qilindi',
    successText: 'Menejerimiz tez orada siz bilan bog‘lanadi.',
    again: 'Yana so‘rov yuborish',
    errorPhone: 'Telefon raqamni to‘g‘ri kiriting: +998 90 123 45 67',
    errorName: 'Ismingizni kiriting',
    errorGeneric: 'Yuborib bo‘lmadi. Iltimos, qo‘ng‘iroq qiling yoki keyinroq urinib ko‘ring.',
    errorRate: 'Juda ko‘p so‘rov yuborildi. Birozdan so‘ng urinib ko‘ring.',
    disabledTitle: 'Bron uchun qo‘ng‘iroq qiling',
    disabledText: 'Bo‘sh sanalar va narxlar haqida menejerimiz telefon orqali maslahat beradi.',
    packagePrefix: 'Paket: ',
    hallPrefix: 'Zal: ',
  },
  contact: {
    eyebrow: 'Aloqa',
    title: 'Bizga tashrif buyuring',
    address: 'Manzil',
    hours: 'Ish vaqti',
    phones: 'Telefon',
    social: 'Ijtimoiy tarmoqlar',
    directions: 'Yo‘nalish olish',
    openMap: 'Xaritada ochish',
    mapLoading: 'Xarita yuklanmoqda…',
  },
  footer: {
    rights: 'Barcha huquqlar himoyalangan.',
    staff: 'Xodimlar uchun kirish',
    made: 'Har bir to‘y — bir umrlik xotira.',
  },
  loading: 'Yuklanmoqda…',
  loadError: 'Ma’lumotlarni yuklab bo‘lmadi. Sahifani yangilang.',
  retry: 'Qayta urinish',
  season: {
    winter: 'Qishki ertak to‘ylari',
    spring: 'Bahor nafasi',
    summer: 'Yozgi bayramlar fasli',
    autumn: 'Oltin kuz to‘ylari',
  },
  lang: 'Русский',
  menu: 'Menyu',
};

type Dict = typeof uz;

const ru: Dict = {
  nav: {
    about: 'О нас',
    halls: 'Залы',
    packages: 'Меню',
    calendar: 'Свободные даты',
    faq: 'Вопросы',
    gallery: 'Галерея',
    booking: 'Бронь',
    contact: 'Контакты',
  },
  cta: {
    book: 'Забронировать дату',
    call: 'Позвонить',
    packages: 'Смотреть меню',
    calendar: 'Свободные даты',
  },
  scroll: 'Вниз',
  about: { eyebrow: 'О нас' },
  features: { eyebrow: 'Услуги', title: 'Всё для вашей свадьбы — в одном месте' },
  halls: {
    eyebrow: 'Наши залы',
    title: 'Зал для любого торжества',
    capacity: 'до {n} гостей',
    request: 'Запросить этот зал',
    prev: 'Предыдущее фото',
    next: 'Следующее фото',
  },
  calendar: {
    eyebrow: 'Свободные даты',
    title: 'Ваша дата свободна? Узнайте сейчас',
    subtitle:
      'Нажмите на свободный день — он попадёт в форму брони. Окончательно дату подтвердит менеджер по телефону.',
    months: [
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
    ],
    weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    free: 'Свободно',
    partial: 'Частично занято',
    busy: 'Занято',
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    weekends: 'Ближайшие свободные выходные',
    hallsFree: 'свободно залов: {n}',
    picked: 'Выбранная дата',
    book: 'Отправить заявку на эту дату',
  },
  testimonials: {
    eyebrow: 'Отзывы',
    title: 'Те, кто провёл свой счастливый день с нами',
    prev: 'Назад',
    next: 'Вперёд',
  },
  steps: {
    eyebrow: 'Как забронировать',
    title: 'Свадьба мечты — в четыре шага',
    items: [
      {
        title: 'Оставьте заявку',
        text: 'Заполните форму или позвоните — менеджер расскажет о свободных датах и ценах.',
      },
      {
        title: 'Посмотрите зал',
        text: 'Приезжайте и увидьте зал своими глазами, вместе подберём меню и оформление.',
      },
      {
        title: 'Забронируйте дату',
        text: 'После договорённости и предоплаты дата закрепляется только за вами.',
      },
      {
        title: 'Наслаждайтесь праздником',
        text: 'В день свадьбы всё организуем мы — вам остаётся встречать гостей.',
      },
    ],
  },
  faq: { eyebrow: 'Вопросы и ответы', title: 'Частые вопросы' },
  packages: {
    eyebrow: 'Пакеты меню',
    title: 'Выберите свой дастархан',
    subtitle: 'Каждый пакет — полноценное меню, тщательно составленное нашими поварами.',
    guests: '{n} гостей',
    full: 'Полный сервис',
    food: 'Только блюда',
    priceOnRequest: 'Цена — по телефону',
    perEvent: 'за торжество',
    perGuest: 'за гостя',
    details: 'Состав меню',
    choose: 'Запросить этот пакет',
    kinds: '{n} видов',
    empty: 'Пакеты скоро появятся.',
  },
  gallery: {
    eyebrow: 'Галерея',
    title: 'Моменты наших вечеров',
    all: 'Все',
    empty: 'Фотографии скоро появятся.',
    close: 'Закрыть',
    prev: 'Назад',
    next: 'Вперёд',
  },
  booking: {
    eyebrow: 'Бронь',
    title: 'Забронируйте дату сегодня',
    subtitle:
      'Оставьте заявку — наш менеджер скоро перезвонит и расскажет о свободных датах и ценах.',
    name: 'Ваше имя',
    phone: 'Номер телефона',
    date: 'Дата свадьбы',
    guests: 'Количество гостей',
    message: 'Пожелания',
    messagePlaceholder: 'Например: вечерняя свадьба, живая музыка…',
    submit: 'Отправить заявку',
    sending: 'Отправляем…',
    privacy: 'Ваши данные используются только для связи с вами.',
    successTitle: 'Спасибо! Заявка принята',
    successText: 'Наш менеджер скоро свяжется с вами.',
    again: 'Отправить ещё',
    errorPhone: 'Введите номер правильно: +998 90 123 45 67',
    errorName: 'Введите ваше имя',
    errorGeneric: 'Не удалось отправить. Пожалуйста, позвоните или попробуйте позже.',
    errorRate: 'Слишком много заявок. Попробуйте чуть позже.',
    disabledTitle: 'Для брони позвоните нам',
    disabledText: 'О свободных датах и ценах расскажет менеджер по телефону.',
    packagePrefix: 'Пакет: ',
    hallPrefix: 'Зал: ',
  },
  contact: {
    eyebrow: 'Контакты',
    title: 'Приходите к нам',
    address: 'Адрес',
    hours: 'Часы работы',
    phones: 'Телефон',
    social: 'Соцсети',
    directions: 'Построить маршрут',
    openMap: 'Открыть на карте',
    mapLoading: 'Карта загружается…',
  },
  footer: {
    rights: 'Все права защищены.',
    staff: 'Вход для сотрудников',
    made: 'Каждая свадьба — память на всю жизнь.',
  },
  loading: 'Загрузка…',
  loadError: 'Не удалось загрузить данные. Обновите страницу.',
  retry: 'Повторить',
  season: {
    winter: 'Зимняя сказка',
    spring: 'Дыхание весны',
    summer: 'Сезон летних торжеств',
    autumn: 'Золотая осень',
  },
  lang: "O'zbekcha",
  menu: 'Меню',
};

const DICTS: Record<Lang, Dict> = { uz, ru };
const STORAGE_KEY = 'gavhar-site-lang';

function initialLang(): Lang {
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (fromUrl === 'ru' || fromUrl === 'uz') return fromUrl;
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === 'ru' ? 'ru' : 'uz';
}

interface I18n {
  lang: Lang;
  t: Dict;
  setLang: (lang: Lang) => void;
  /** "{n} mehmon" kabi shablonni to'ldiradi. */
  fmt: (template: string, n: number | string) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem(STORAGE_KEY, next);
    const url = new URL(window.location.href);
    if (next === 'ru') url.searchParams.set('lang', 'ru');
    else url.searchParams.delete('lang');
    window.history.replaceState(null, '', url);
  }, []);

  const value = useMemo<I18n>(
    () => ({
      lang,
      t: DICTS[lang],
      setLang,
      fmt: (template, n) => template.replace('{n}', String(n)),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18n {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
