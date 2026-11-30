import type { Lang } from '../core/types'

export interface Resource { title: string; url?: string; kind: 'словарь' | 'курс' | 'видео' | 'подкаст' | 'чтение' | 'учебник' | 'инструмент' | 'корпус'; levels: string; skill: string; why: string; free: boolean }

const yt = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`

// Real, publicly known resources. Books are listed without links (buy/borrow anywhere).
export const RESOURCES: Record<Lang | 'all', Resource[]> = {
  all: [
    { title: 'Anki', url: 'https://apps.ankiweb.net/', kind: 'инструмент', levels: 'все', skill: 'память', why: 'Интервальные повторения с FSRS; можно импортировать экспорт словаря lingva.', free: true },
    { title: 'Tatoeba', url: 'https://tatoeba.org/', kind: 'корпус', levels: 'A2+', skill: 'лексика в контексте', why: 'Открытая база переведённых предложений (CC BY) — примеры употребления.', free: true },
    { title: 'Forvo', url: 'https://forvo.com/', kind: 'словарь', levels: 'все', skill: 'произношение', why: 'Произношение слов носителями разных регионов.', free: true },
    { title: 'YouGlish', url: 'https://youglish.com/', kind: 'инструмент', levels: 'B1+', skill: 'живая речь', why: 'Показывает, как слово звучит в реальных видео с YouTube.', free: true },
    { title: 'Reverso Context', url: 'https://context.reverso.net/', kind: 'словарь', levels: 'A2+', skill: 'значения в контексте', why: 'Параллельные тексты: как слово переводится в реальных контекстах.', free: true },
    { title: 'Language Reactor', url: 'https://www.languagereactor.com/', kind: 'инструмент', levels: 'B1+', skill: 'аудирование', why: 'Двойные субтитры и словарь по клику в Netflix и YouTube (расширение Chrome).', free: true },
  ],
  en: [
    { title: 'BBC Learning English', url: 'https://www.bbc.co.uk/learningenglish/', kind: 'курс', levels: 'A2–C1', skill: 'аудирование, грамматика', why: 'Бесплатные курсы, 6 Minute English, разборы грамматики и новостей.', free: true },
    { title: 'Cambridge Dictionary', url: 'https://dictionary.cambridge.org/', kind: 'словарь', levels: 'все', skill: 'лексика', why: 'Толковый словарь для изучающих: уровень CEFR, британское и американское произношение.', free: true },
    { title: "Oxford Learner's Dictionaries", url: 'https://www.oxfordlearnersdictionaries.com/', kind: 'словарь', levels: 'все', skill: 'лексика', why: 'Пометки Oxford 3000/5000 — самые нужные слова по уровням.', free: true },
    { title: 'English Profile', url: 'https://www.englishprofile.org/', kind: 'корпус', levels: 'A1–C2', skill: 'лексика, грамматика', why: 'Какие слова и конструкции реально используют на каждом уровне CEFR.', free: true },
    { title: 'Raymond Murphy — English Grammar in Use', kind: 'учебник', levels: 'A2–B2', skill: 'грамматика', why: 'Классика: разворот = правило + упражнения; хорош для закрытия пробелов.', free: false },
    { title: "Rachel's English (YouTube)", url: yt("Rachel's English"), kind: 'видео', levels: 'B1+', skill: 'произношение', why: 'Американское произношение, связная речь, интонация.', free: true },
  ],
  de: [
    { title: 'DW Learn German', url: 'https://learngerman.dw.com/', kind: 'курс', levels: 'A1–C1', skill: 'всё', why: 'Бесплатные курсы Deutsche Welle (Nicos Weg и др.) с видео и упражнениями.', free: true },
    { title: 'nachrichtenleicht', url: 'https://www.nachrichtenleicht.de/', kind: 'чтение', levels: 'A2–B1', skill: 'чтение, аудирование', why: 'Новости простым немецким от Deutschlandfunk, с аудио.', free: true },
    { title: 'DWDS', url: 'https://www.dwds.de/', kind: 'словарь', levels: 'B1+', skill: 'лексика', why: 'Словарь и корпус: значения, частотность, реальные примеры.', free: true },
    { title: 'Duden', url: 'https://www.duden.de/', kind: 'словарь', levels: 'все', skill: 'орфография, род', why: 'Нормативный словарь: род, множественное число, ударение.', free: true },
    { title: 'Easy German (YouTube)', url: yt('Easy German'), kind: 'видео', levels: 'A2–C1', skill: 'живая речь', why: 'Уличные интервью с субтитрами — разговорный немецкий.', free: true },
    { title: 'Dreyer/Schmitt — Lehr- und Übungsbuch der deutschen Grammatik', kind: 'учебник', levels: 'A2–C1', skill: 'грамматика', why: 'Системная грамматика с упражнениями и ключами.', free: false },
  ],
  es: [
    { title: 'RAE — Diccionario de la lengua española', url: 'https://dle.rae.es/', kind: 'словарь', levels: 'B1+', skill: 'лексика', why: 'Нормативный словарь Королевской академии.', free: true },
    { title: 'FundéuRAE', url: 'https://www.fundeu.es/', kind: 'чтение', levels: 'B2+', skill: 'норма, современное употребление', why: 'Разборы сомнительных случаев и новых слов.', free: true },
    { title: 'SpanishDict', url: 'https://www.spanishdict.com/', kind: 'словарь', levels: 'все', skill: 'спряжения', why: 'Полные таблицы спряжений и примеры.', free: true },
    { title: 'Dreaming Spanish', url: 'https://www.dreamingspanish.com/', kind: 'видео', levels: 'A0–C1', skill: 'аудирование', why: 'Тысячи видео по методу понятного ввода (comprehensible input), часть бесплатна.', free: false },
    { title: 'Coffee Break Spanish', url: 'https://coffeebreaklanguages.com/', kind: 'подкаст', levels: 'A1–B2', skill: 'аудирование, грамматика', why: 'Структурированный подкаст с объяснениями.', free: true },
    { title: 'Easy Spanish (YouTube)', url: yt('Easy Spanish street interviews'), kind: 'видео', levels: 'A2–C1', skill: 'живая речь', why: 'Интервью в Испании и Латинской Америке — разные акценты.', free: true },
  ],
  pl: [
    { title: 'Słownik języka polskiego PWN', url: 'https://sjp.pwn.pl/', kind: 'словарь', levels: 'B1+', skill: 'лексика', why: 'Толковый словарь и «Poradnia językowa» — ответы на вопросы о норме.', free: true },
    { title: 'Wielki słownik języka polskiego', url: 'https://wsjp.pl/', kind: 'словарь', levels: 'B2+', skill: 'лексика, сочетаемость', why: 'Подробные значения, сочетаемость и примеры из корпуса.', free: true },
    { title: 'NAVOICA — открытые курсы польского как иностранного', url: 'https://www.navoica.pl/', kind: 'курс', levels: 'A1–B1', skill: 'всё', why: 'Бесплатные MOOC-курсы, поддерживаемые государством.', free: true },
    { title: 'Easy Polish (YouTube)', url: yt('Easy Polish'), kind: 'видео', levels: 'A2–C1', skill: 'живая речь', why: 'Уличные интервью с субтитрами.', free: true },
    { title: 'Polski krok po kroku', kind: 'учебник', levels: 'A1–B1', skill: 'всё', why: 'Популярный учебник польского как иностранного с аудио.', free: false },
  ],
  ar: [
    { title: 'Al Jazeera Learning Arabic', url: 'https://learning.aljazeera.net/en', kind: 'курс', levels: 'A0–C1', skill: 'чтение, аудирование, MSA', why: 'Бесплатные уроки от алфавита до языка СМИ, тест уровня, показ/скрытие огласовок.', free: true },
    { title: 'Almaany', url: 'https://www.almaany.com/', kind: 'словарь', levels: 'все', skill: 'лексика', why: 'Большой словарь с переводами и корнями.', free: true },
    { title: 'Living Arabic', url: 'https://www.livingarabic.com/', kind: 'словарь', levels: 'A2+', skill: 'диалекты', why: 'Словари MSA и диалектов (левантийский, египетский и др.) с корнями.', free: true },
    { title: 'Madinah Arabic', url: 'https://www.madinaharabic.com/', kind: 'курс', levels: 'A0–B1', skill: 'грамматика MSA', why: 'Бесплатный курс классической/литературной грамматики.', free: true },
    { title: 'Lingualism', url: 'https://lingualism.com/', kind: 'учебник', levels: 'A1–B2', skill: 'диалекты', why: 'Материалы по египетскому и левантийскому диалектам и MSA.', free: false },
    { title: 'Al-Kitaab fii Taʿallum al-ʿArabiyya (Georgetown)', kind: 'учебник', levels: 'A1–B2', skill: 'всё', why: 'Распространённый университетский учебник MSA с элементами диалектов.', free: false },
    { title: 'Easy Arabic (YouTube)', url: yt('Easy Arabic street interviews'), kind: 'видео', levels: 'A2+', skill: 'диалекты', why: 'Уличные интервью в Египте, Палестине и Тунисе.', free: true },
  ],
}
