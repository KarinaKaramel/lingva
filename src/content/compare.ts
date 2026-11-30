import type { Lang } from '../core/types'

export interface CompareTable { title: string; note?: string; rows: { label: string; cells: Partial<Record<Lang, string>> }[] }

export const COMPARE: CompareTable[] = [
  {
    title: 'Время и аспект: одна мысль',
    note: 'Русский различает вид глагола, английский — аспект (simple/continuous/perfect), испанский — ещё и два прошедших, польский близок к русскому.',
    rows: [
      { label: 'Привычка: я работаю', cells: { en: 'I work', de: 'Ich arbeite', es: 'Trabajo', pl: 'Pracuję', ar: 'أعمل' } },
      { label: 'Прямо сейчас', cells: { en: "I'm working", de: 'Ich arbeite gerade', es: 'Estoy trabajando', pl: 'Pracuję (teraz)', ar: 'أعمل الآن' } },
      { label: 'Законченное: я написала письмо', cells: { en: 'I wrote the letter', de: 'Ich habe den Brief geschrieben', es: 'Escribí la carta', pl: 'Napisałam list', ar: 'كتبتُ الرسالة' } },
      { label: 'Результат сейчас', cells: { en: "I've written the letter", de: 'Ich habe den Brief geschrieben', es: 'He escrito la carta', pl: 'Napisałam list', ar: 'لقد كتبتُ الرسالة' } },
      { label: 'План: напишу', cells: { en: "I'm going to write / I'll write", de: 'Ich werde schreiben / Ich schreibe morgen', es: 'Voy a escribir / Escribiré', pl: 'Napiszę', ar: 'سأكتب' } },
    ],
  },
  {
    title: 'Падежи',
    rows: [
      { label: 'Сколько', cells: { en: 'нет (кроме местоимений: I/me)', de: '4: Nom, Akk, Dat, Gen', es: 'нет (кроме местоимений: lo/le)', pl: '7, включая звательный', ar: '3 (إعراب): видны в огласовках' } },
      { label: 'Где видно', cells: { en: 'порядок слов', de: 'артикль и окончания', es: 'предлоги, порядок', pl: 'окончания слов', ar: 'краткие гласные на конце' } },
    ],
  },
  {
    title: 'Порядок слов',
    rows: [
      { label: 'Базовый', cells: { en: 'SVO, строгий', de: 'глагол на 2-м месте; в придаточном — в конце', es: 'SVO, гибкий, подлежащее часто опускается', pl: 'свободный (SVO нейтральный), подлежащее опускается', ar: 'VSO в глагольном предложении, SVO в именном' } },
      { label: 'Вопрос', cells: { en: 'do/does + инверсия', de: 'глагол на 1-е место', es: 'интонация, ¿…?', pl: 'czy + порядок как в утверждении', ar: 'هل / أ + утверждение' } },
    ],
  },
  {
    title: 'Формальность («ты» и «вы»)',
    rows: [
      { label: 'Ты / вы', cells: { en: 'you (одно слово); вежливость через could/would', de: 'du / Sie', es: 'tú / usted (Исп.: vosotros; Лат. Ам.: ustedes)', pl: 'ty / pan, pani + 3-е лицо', ar: 'أنتَ/أنتِ; уважительно: حضرتك (разг.)' } },
    ],
  },
  {
    title: 'Артикли',
    rows: [
      { label: 'Определённый', cells: { en: 'the', de: 'der / die / das', es: 'el / la / los / las', pl: '—', ar: 'ال' } },
      { label: 'Неопределённый', cells: { en: 'a / an', de: 'ein / eine', es: 'un / una', pl: '—', ar: 'танвин (ـٌ)' } },
    ],
  },
  {
    title: 'Ложные друзья между языками',
    note: 'Похожие слова — не всегда одно значение.',
    rows: [
      { label: 'actual / aktuell', cells: { en: 'actual = фактический', de: 'aktuell = текущий, актуальный', es: 'actual = текущий', pl: 'aktualny = текущий' } },
      { label: 'eventually', cells: { en: 'eventually = в конце концов', de: 'eventuell = возможно', es: 'eventualmente = возможно, при случае', pl: 'ewentualnie = возможно, в крайнем случае' } },
      { label: 'sympathetic', cells: { en: 'sympathetic = сочувствующий', de: 'sympathisch = приятный', es: 'simpático = приятный', pl: 'sympatyczny = симпатичный' } },
      { label: 'embarrassed', cells: { en: 'embarrassed = смущённый', es: 'embarazada = беременная!' } },
      { label: 'Gift / gift', cells: { en: 'gift = подарок', de: 'das Gift = яд' } },
      { label: 'похоже на русский', cells: { pl: 'dywan = ковёр, uroda = красота, sklep = магазин, zapominać = забывать' } },
    ],
  },
  {
    title: 'Произношение: на что обратить внимание',
    rows: [
      { label: 'Главное', cells: { en: 'долгота гласных, th, редукция', de: 'умлауты, ich/ach-Laut, долгота', es: 'чистые гласные, r/rr, ударение по правилам', pl: 'шипящие sz/ś, носовые ą/ę, ударение на предпоследний', ar: 'гортанные ح ع, эмфатические ص ض ط ظ' } },
    ],
  },
]

/** One thought — five languages (model answers for checking). */
export const MULTI: { ru: string; a: Record<Lang, string[]> }[] = [
  {
    ru: 'Я учу этот язык, потому что люблю путешествовать.',
    a: {
      en: ["I'm learning this language because I love travelling.", "I'm learning this language because I love traveling.", 'I am learning this language because I love to travel.', 'I learn this language because I like travelling.', "I'm learning this language because I like to travel."],
      de: ['Ich lerne diese Sprache, weil ich gern reise.', 'Ich lerne diese Sprache, weil ich Reisen liebe.', 'Ich lerne diese Sprache, weil ich gerne reise.'],
      es: ['Estoy aprendiendo este idioma porque me encanta viajar.', 'Aprendo este idioma porque me encanta viajar.', 'Aprendo este idioma porque me gusta viajar.', 'Estudio este idioma porque me gusta viajar.'],
      pl: ['Uczę się tego języka, bo lubię podróżować.', 'Uczę się tego języka, ponieważ lubię podróżować.', 'Uczę się tego języka, bo uwielbiam podróżować.'],
      ar: ['أتعلم هذه اللغة لأنني أحب السفر.', 'أتعلم هذه اللغة لأني أحب السفر.'],
    },
  },
  {
    ru: 'Вчера я работала до вечера.',
    a: {
      en: ['Yesterday I worked until the evening.', 'I worked until the evening yesterday.', 'Yesterday I worked until evening.', 'I worked till the evening yesterday.'],
      de: ['Gestern habe ich bis zum Abend gearbeitet.', 'Ich habe gestern bis zum Abend gearbeitet.'],
      es: ['Ayer trabajé hasta la noche.', 'Ayer trabajé hasta tarde.', 'Ayer estuve trabajando hasta la noche.'],
      pl: ['Wczoraj pracowałam do wieczora.', 'Pracowałam wczoraj do wieczora.'],
      ar: ['عملت أمس حتى المساء.', 'أمس عملت حتى المساء.'],
    },
  },
  {
    ru: 'Можно счёт, пожалуйста?',
    a: {
      en: ['Can I have the bill, please?', 'Could I have the bill, please?', 'Could I have the check, please?', 'Can I have the check, please?', 'The bill, please.'],
      de: ['Kann ich bitte die Rechnung haben?', 'Die Rechnung, bitte.', 'Könnte ich bitte die Rechnung haben?', 'Zahlen, bitte.'],
      es: ['La cuenta, por favor.', '¿Me trae la cuenta, por favor?', '¿Me puede traer la cuenta, por favor?'],
      pl: ['Poproszę rachunek.', 'Czy mogę prosić o rachunek?', 'Rachunek, proszę.'],
      ar: ['الحساب من فضلك.', 'الحساب لو سمحت.'],
    },
  },
]
