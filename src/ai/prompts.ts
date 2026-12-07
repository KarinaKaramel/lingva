import { db, profileTracks, type Profile } from '../core/db'
import type { Lang, Lesson, Topic, WordEntry } from '../core/types'
import { cefrLabel, ERROR_LABEL } from '../core/types'
import { LANG_META } from '../content/languages'
import { CURRICULA } from '../content'
import { cached, dictLookup, generate } from './client'

export const PROMPT_VERSION = 1

const TRACK_RU: Record<string, string> = { full: 'полное изучение', restore: 'восстановление забытого', maintain: 'поддержание уровня', speaking: 'разговорная речь', intensive: 'интенсив', vocab: 'словарный запас', professional: 'профессиональный язык', exam: 'подготовка к экзамену', gaps: 'грамматические пробелы' }

const BASE = `Ты — опытный методист и преподаватель иностранных языков, лингвист и специалист по когнитивной психологии.
Ученица — взрослая русско- и украиноязычная женщина (технический писатель/бизнес-аналитик в IT), интересы: психология, IT, бизнес-анализ, финансы, отношения, путешествия, спорт.
Правила: объясняй по-русски, понятно и точно; не выдумывай значения, частотность, этимологию и источники — если не уверен, так и скажи;
различай грамматическую ошибку, неестественность и стилистическое улучшение; не исправляй правильное только потому, что есть более частый вариант;
для арабского указывай, MSA это или диалект; уважай вариант языка, выбранный ученицей.`

export async function learnerContext(lang: Lang, profile?: Profile) {
  const p = profile ?? (await db.profiles.get(lang))
  const errs = (await db.errors.where('lang').equals(lang).filter((e) => !e.deleted && e.fixedStreak < 3).toArray())
    .sort((a, b) => b.count - a.count).slice(0, 8)
  const variant = p?.variant ? LANG_META[lang].variants.find((v) => v.id === p.variant)?.label : undefined
  return [
    `Язык: ${LANG_META[lang].name}${variant ? ` (${variant})` : ''}.`,
    `Оценка уровня: ${p?.overall ? cefrLabel(p.overall) : 'не определён'}; цель: ${p ? cefrLabel(p.target) : '—'}.`,
    p ? `Траектории обучения: ${profileTracks(p).map((t) => TRACK_RU[t]).join(', ')}.` : '',
    errs.length ? `Типичные ошибки: ${errs.map((e) => `[${ERROR_LABEL[e.type]}] «${e.given}» → «${e.correct}»`).join('; ')}.` : '',
  ].filter(Boolean).join('\n')
}

export interface Judgement { verdict: 'correct' | 'partial' | 'wrong'; score: number; explanation: string; errorType?: keyof typeof ERROR_LABEL; styleOnly?: boolean; better?: string }

export async function judgeAnswer(lang: Lang, task: string, given: string, accepted: string[]): Promise<Judgement> {
  return generate<Judgement>({
    json: true,
    system: BASE,
    prompt: `${await learnerContext(lang)}
Задание: ${task}
Эталонные ответы: ${accepted.map((a) => `«${a}»`).join(', ')}
Ответ ученицы: «${given}»
Оцени, правилен ли ответ ПО СМЫСЛУ и грамматике, даже если он не совпадает с эталоном. Верни JSON:
{"verdict":"correct|partial|wrong","score":0..1,"explanation":"кратко по-русски, почему","errorType":"grammar|vocab|spelling|wordOrder|context|government|style|literal|langMix|falseFriend|null","styleOnly":true|false,"better":"более естественный вариант или null"}`,
  })
}

const LESSON_JSON = `Верни ТОЛЬКО JSON такой структуры:
{"title":"","goal":"","outcome":[""],"review":"md","intro":"md","grammar":"md","vocab":[{"w":"","tr":"","pos":"","note":"","ex":"","exTr":""}],
"examples":[{"t":"","tr":"","note":""}],"dialogue":{"title":"","lines":[{"who":"","t":"","tr":""}]},
"exercises":[ один из типов:
 {"id":"e1","t":"mcq","stage":1,"skill":"grammar","q":"","opts":["",""],"a":0,"why":""}
 {"id":"e2","t":"gap","stage":3,"q":"… ___ …","a":["все правильные варианты"],"why":""}
 {"id":"e3","t":"order","stage":3,"words":[""],"a":["правильные предложения"],"tr":""}
 {"id":"e4","t":"match","stage":2,"pairs":[["",""]]}
 {"id":"e5","t":"translate","stage":4,"dir":"to","src":"русская фраза","a":["несколько правильных переводов"]}
 {"id":"e6","t":"fix","stage":3,"q":"предложение с ошибкой","a":["исправленные варианты"],"why":""}
 {"id":"e7","t":"transform","stage":4,"q":"","instr":"","a":[""]}
 {"id":"e8","t":"listen","stage":2,"text":"фраза на языке","q":"вопрос по-русски","opts":[""],"a":0}
 {"id":"e9","t":"dictation","stage":4,"text":"фраза"}
 {"id":"e10","t":"speak","stage":5,"prompt":"","target":""} ],
"speaking":["вопросы для разговора"],"writing":{"prompt":"","minWords":40},"feynman":"вопрос для объяснения своими словами","exam":[10 упражнений типов mcq/gap/fix/translate],"cheatsheet":"md, максимум 1 страница"}`

/** Lessons of one topic: every topic is a short series, like a textbook unit. */
export const LESSON_PARTS = [
  { n: 1, title: 'Знакомство с темой', what: 'объяснение, первая лексика, практика' },
  { n: 2, title: 'Закрепление и применение', what: 'нюансы, новые слова, речь и письмо' },
] as const

export const lessonKey = (topicId: string, part: number) => part === 1 ? `lesson:${topicId}:v${PROMPT_VERSION}` : `lesson:${topicId}:p${part}:v${PROMPT_VERSION}`

function prevTitles(lang: Lang, topic: Topic) {
  const cur = CURRICULA[lang]
  const idx = cur.topics.findIndex((t) => t.id === topic.id)
  return cur.topics.slice(Math.max(0, idx - 4), idx).map((t) => t.title).join('; ')
}

/** AI lesson 1 built strictly from the approved curriculum topic and previous topics. */
export async function generateLesson(lang: Lang, topic: Topic): Promise<Lesson> {
  return cached(lessonKey(topic.id, 1), 'lesson', async () => {
    const l = await generate<Omit<Lesson, 'id' | 'topicId' | 'lang' | 'version' | 'source'>>({
      json: true, tier: 'smart', system: BASE,
      prompt: `${await learnerContext(lang)}
Составь полноценный урок по теме программы. Уровень CEFR темы: ${cefrLabel(topic.level)}. Тема: «${topic.title}». Содержание темы: ${topic.summary}. Цель «умею»: ${topic.cando}.
Это урок 1 из 2 по теме: «${LESSON_PARTS[0].title}».
Предыдущие темы (опирайся на них, не повторяй): ${prevTitles(lang, topic) || '—'}.
Требования: подробное объяснение «почему так», формулы и таблицы в Markdown, когда используется и когда НЕТ, отличие от похожих конструкций, исключения, типичные ошибки русскоязычных, разговорные и формальные варианты; естественные современные примеры; диалог; 10–12 упражнений разных типов по возрастающей стадии (1 узнавание → 5 свободное применение), у каждого "why"; экзамен из 10 вопросов по возрастающей сложности; одностраничная шпаргалка.
${LESSON_JSON}`,
    })
    return { ...l, id: `${topic.id}.ai1`, topicId: topic.id, lang, version: 1, source: 'ai' } as Lesson
  })
}

/** AI lesson 2: consolidation and use, built on lesson 1 of the same topic. */
export async function generateLessonPart2(lang: Lang, topic: Topic, first?: Lesson): Promise<Lesson> {
  return cached(lessonKey(topic.id, 2), 'lesson', async () => {
    const recap = first ? `Урок 1 уже пройден. Его цель: ${first.goal}. Уже введённые слова: ${first.vocab.map((v) => v.w).join(', ')}.` : 'Урок 1 по теме уже пройден.'
    const l = await generate<Omit<Lesson, 'id' | 'topicId' | 'lang' | 'version' | 'source'>>({
      json: true, tier: 'smart', system: BASE,
      prompt: `${await learnerContext(lang)}
Составь урок 2 из 2 по теме программы — «${LESSON_PARTS[1].title}». Уровень CEFR темы: ${cefrLabel(topic.level)}. Тема: «${topic.title}». Содержание темы: ${topic.summary}. Цель «умею»: ${topic.cando}.
${recap}
Предыдущие темы: ${prevTitles(lang, topic) || '—'}.
Требования: "review" — короткое напоминание правила из урока 1 (таблица/формула); "grammar" — НЕ повторяй базовое объяснение, а углубляй: тонкие случаи, исключения, сравнение с похожими конструкциями, разговорный и формальный регистр, ловушки для русскоязычных; 10–15 НОВЫХ слов и выражений по теме (не из урока 1) с примерами; связный текст или диалог в реальной жизненной ситуации; 12–14 упражнений с упором на стадии 3–5 (перевод, исправление ошибок, трансформация, свободная речь), у каждого "why"; 3–4 вопроса для разговора; письменное задание; экзамен из 10 вопросов, сложнее, чем в уроке 1; шпаргалка-дополнение к уроку 1.
${LESSON_JSON}`,
    })
    return { ...l, id: `${topic.id}.ai2`, topicId: topic.id, lang, version: 1, source: 'ai' } as Lesson
  })
}

/** Rich word card grounded in Wiktionary text when available. */
export async function wordCard(lang: Lang, word: string, context?: string): Promise<WordEntry> {
  return cached(`word:${lang}:${word.toLowerCase()}:v${PROMPT_VERSION}`, 'word', async () => {
    const wk = await dictLookup(lang, word)
    const e = await generate<WordEntry>({
      json: true, system: BASE,
      prompt: `${await learnerContext(lang)}
Составь словарную карточку для «${word}»${context ? ` (встретилось в контексте: «${context}»)` : ''}. Если это форма слова — дай лемму.
${wk ? `Опорные данные из Wiktionary (CC BY-SA), используй их как источник и не противоречь им:\n${wk.extract.slice(0, 3500)}` : 'Опорных данных словаря нет — указывай только то, в чём уверен.'}
Значения упорядочь по актуальности; редкие/устаревшие помечай register="rare"/"dated" и frequent=false. Сленг — только если он реально употребим, с пометкой.
Верни JSON: {"lemma":"","forms":"","ipa":"","stress":"","translit":"(для арабского)","pos":"","cefr":"A1..C2 или null","frequency":"очень частое/частое/среднее/редкое",
"senses":[{"id":"s1","meaning":"по-русски","pos":"","register":"нейтр./разг./офиц./проф./сленг/устар./редк.","frequent":true,"examples":[{"t":"","tr":""}],"collocations":[""]}],
"idioms":[{"t":"","tr":""}],"synonyms":[{"w":"","diff":"чем отличается"}],"antonyms":[""],"family":["однокоренные"],"government":"управление/предлоги","mistakes":["типичные ошибки"],"regional":"региональные/возрастные особенности","sources":["Wiktionary" если использовал]}`,
    })
    return { ...e, aiGenerated: true, sources: wk ? [...new Set([...(e.sources ?? []), wk.url])] : e.sources }
  })
}

export interface TutorReply { reply: string; corrections: { frag: string; fix: string; why: string; kind: 'error' | 'style' }[]; newWords?: string[] }

export const TUTOR_MODES: Record<string, string> = {
  teacher: 'Преподаватель: объясняет и даёт мини-упражнения по слабым местам.',
  partner: 'Собеседник: живой разговор на изучаемом языке, постепенно усложняет речь.',
  examiner: 'Экзаменатор: задаёт вопросы по пройденному, без подсказок, оценивает.',
  grammar: 'Грамматический консультант: отвечает на вопросы о правилах.',
  pronunciation: 'Тренер произношения: даёт фразы для повторения и разбирает трудные звуки.',
  mentor: 'Наставник: помогает с планом, мотивацией без давления, стратегией изучения.',
  editor: 'Редактор: правит тексты, объясняет разницу ошибки и стиля.',
  native: 'Носитель языка в ролевой ситуации: играет роль, говорит естественно.',
}

export async function tutorTurn(lang: Lang, mode: string, history: { role: 'user' | 'tutor'; text: string }[], opts: { correction: string; immersion: boolean; scenario?: string }) {
  return generate<TutorReply>({
    json: true, system: BASE,
    history: history.slice(-12).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text })),
    prompt: `${await learnerContext(lang)}
Режим: ${TUTOR_MODES[mode] ?? mode}${opts.scenario ? `. Ситуация: ${opts.scenario}` : ''}.
Язык ответа: ${opts.immersion ? 'только изучаемый язык (погружение), адаптированный к уровню' : 'изучаемый язык для реплик, русский — для пояснений'}.
Режим исправлений: ${opts.correction} (immediate — сразу; afterTurn — после реплики; afterTalk — не исправляй сейчас, только запоминай; criticalOnly — только серьёзные; none — не исправляй).
Ответь на последнюю реплику ученицы. Верни JSON: {"reply":"твоя реплика","corrections":[{"frag":"фрагмент ученицы","fix":"исправление","why":"кратко","kind":"error|style"}],"newWords":["полезные новые слова из твоей реплики"]}`,
  })
}

export async function talkReport(lang: Lang, transcript: string) {
  return generate<string>({
    system: BASE,
    prompt: `${await learnerContext(lang)}\nВот разговор с ученицей:\n${transcript.slice(-6000)}\nСоставь отчёт в Markdown: 1) ошибки с примерами её фраз и правильными вариантами (отличай ошибки от стилистики); 2) что звучало неестественно и как сказали бы носители; 3) новые полезные слова; 4) 3–5 упражнений для закрепления; 5) что получилось хорошо.`,
  })
}

export interface WritingReview {
  corrected: string; natural: string; formal: string; casual: string
  notes: { frag: string; fix: string; why: string; type: keyof typeof ERROR_LABEL }[]
  words: string[]; advice: string[]; score?: number
}
export async function reviewWriting(lang: Lang, task: string, text: string) {
  return generate<WritingReview>({
    json: true, tier: 'smart', system: BASE,
    prompt: `${await learnerContext(lang)}\nЗадание: ${task}\nТекст ученицы:\n${text}\nВерни JSON: {"corrected":"текст с исправлением только ошибок","natural":"как написал бы носитель","formal":"формальная версия","casual":"разговорная версия","notes":[{"frag":"","fix":"","why":"объяснение по-русски","type":"grammar|vocab|spelling|wordOrder|context|government|style|literal|langMix|falseFriend"}],"words":["полезные слова"],"advice":["рекомендации"],"score":0..1}`,
  })
}

export interface FeynmanEval { understood: boolean; gaps: string[]; simpler: string; example: string; followUp: string }
export async function evaluateFeynman(lang: Lang, topicTitle: string, question: string, explanation: string) {
  return generate<FeynmanEval>({
    json: true, system: BASE,
    prompt: `${await learnerContext(lang)}\nТема: ${topicTitle}. Вопрос: ${question}\nОбъяснение ученицы: «${explanation}»\nОцени глубину понимания (метод Фейнмана). Найди неточности и пробелы, объясни проще, дай практический пример и следующий уточняющий вопрос. JSON: {"understood":true|false,"gaps":[""],"simpler":"","example":"","followUp":""}`,
  })
}

export interface SpeechAnalysis {
  transcript: string
  reply?: string
  errors: { frag: string; fix: string; why: string; kind: 'error' | 'style' }[]
  pronunciation: string[]
  fluency: string
  fillers: string[]
  limits: string
}
export async function analyzeSpeech(lang: Lang, audio: { mime: string; data: string }, task: string, target?: string) {
  return generate<SpeechAnalysis>({
    json: true, system: BASE, audio,
    prompt: `${await learnerContext(lang)}\nЗадание: ${task}${target ? `\nЦелевая фраза: «${target}»` : ''}\nПрослушай запись ученицы. Сначала точная транскрипция. Затем ошибки (грамматика/лексика), замечания о произношении, ударении, интонации, беглости, паузах, словах-паразитах. Будь честен о точности: это оценка AI по записи, а не фонетическая экспертиза. JSON: {"transcript":"","errors":[{"frag":"","fix":"","why":"","kind":"error|style"}],"pronunciation":[""],"fluency":"","fillers":[""],"limits":"что нельзя надёжно оценить по этой записи"}`,
  })
}

export async function transcribe(lang: Lang, audio: { mime: string; data: string }) {
  return generate<string>({ system: 'Ты — точный транскрибатор.', audio, prompt: `Транскрибируй речь на языке «${LANG_META[lang].native}» дословно, без комментариев.` })
}

export async function levelFromSample(lang: Lang, kind: 'writing' | 'speaking', task: string, sample: string) {
  return generate<{ level: string; confidence: number; rationale: string; strengths: string[]; weaknesses: string[] }>({
    json: true, tier: 'smart', system: BASE,
    prompt: `${await learnerContext(lang)}\nОцени по CEFR (${kind === 'writing' ? 'письмо' : 'устная речь, транскрипция'}). Задание: ${task}\nОтвет: «${sample}»\nУчитывай дескрипторы CEFR Companion Volume. Не завышай. JSON: {"level":"PreA1|A1|A2|B1|B2|C1|C2","confidence":0..1,"rationale":"","strengths":[""],"weaknesses":[""]}`,
  })
}

export async function readingText(lang: Lang, level: string, topic: string) {
  return generate<{ title: string; text: string; translation: string; questions: { q: string; opts: string[]; a: number }[] }>({
    json: true, system: BASE,
    prompt: `${await learnerContext(lang)}\nНапиши оригинальный связный текст для чтения (Comprehensible Input, чуть выше уровня ${level}) на тему «${topic}», 150–300 слов, естественный современный язык. Затем перевод на русский и 4 вопроса на понимание (по-русски, варианты на русском). JSON: {"title":"","text":"","translation":"","questions":[{"q":"","opts":["","",""],"a":0}]}`,
  })
}

export async function moreExercises(lang: Lang, topic: Topic, focus: string) {
  return generate<{ exercises: Lesson['exercises'] }>({
    json: true, system: BASE,
    prompt: `${await learnerContext(lang)}\nСоставь 6 новых упражнений по теме «${topic.title}» (${cefrLabel(topic.level)}), фокус: ${focus}. Новые контексты, без повторов из урока. Формат упражнений тот же, что в уроках (mcq/gap/fix/translate/transform с полями id,t,q,opts,a,why,stage). JSON: {"exercises":[...]}`,
  })
}
