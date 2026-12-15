import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db, getSetting, now, setSetting, type LessonState } from '../core/db'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Exercise as Ex, Lang } from '../core/types'
import { cefrLabel } from '../core/types'
import { LANG_META } from '../content/languages'
import { courseLessonById, nextCourseLesson, COURSE_VERSION, type CourseLesson } from '../content/course'
import { sectionsOf, type Sec } from '../content/course/sections'

export { sectionsOf }
import { useSession } from '../core/app'
import { aiAvailable } from '../ai/client'
import { recordAttempt, recordCourseLessonPass, recordExam } from '../learning/progress'
import { speak } from '../voice/voice'
import { Bar, Btn, Card, Note, Page } from '../ui/kit'
import { Md } from '../ui/Md'
import { Exercise, SpeakEx, WriteEx, type ExResult } from '../ui/Exercise'
import { WordText, saveWord, normKey, wordsAutoDefault, wordsAutoKey } from '../ui/words'
import { FavButton, exportMd } from './Cheatsheets'

export const PASS = 0.7

export const lessonStateId = (l: CourseLesson) => `${l.lang}|${l.id}`

export default function CoursePlayer() {
  const { id = '' } = useParams()
  const lesson = courseLessonById(decodeURIComponent(id))
  if (!lesson) return <Page><Note tone="bad">Урок не найден.</Note></Page>
  return <Player key={lesson.id} lesson={lesson} />
}

function Player({ lesson }: { lesson: CourseLesson }) {
  const nav = useNavigate()
  const lang = lesson.lang
  useSession(lang, 'lesson')
  const secs = useMemo(() => sectionsOf(lesson), [lesson])
  const [st, setSt] = useState<LessonState | null>(null)
  const stRef = useRef<LessonState | null>(null)
  const tocRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    db.lessonStates.get(lessonStateId(lesson)).then((saved) => {
      const fresh: LessonState = { id: lessonStateId(lesson), lang, lessonId: lesson.id, version: COURSE_VERSION, step: 0, answers: {}, status: 'in_progress', startedAt: now(), updatedAt: now() }
      const s = saved && saved.version === COURSE_VERSION ? saved : fresh
      stRef.current = s
      setSt(s)
    })
  }, [lesson.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { tocRef.current?.querySelector('[data-cur="1"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [st?.step])

  const save = async (patch: Partial<LessonState>) => {
    const n = { ...stRef.current!, ...patch, updatedAt: now() }
    stRef.current = n
    setSt(n)
    await db.lessonStates.put(n)
  }
  const answer = async (ex: Ex, r: ExResult, topicId: string) => {
    await save({ answers: { ...stRef.current!.answers, [ex.id]: { ok: r.score, given: r.given } } })
    await recordAttempt({ lang, topicId, lessonId: lesson.id, exType: ex.t, skill: ex.skill, stage: ex.stage, score: r.score, hint: r.hint, ms: r.ms, at: Date.now(), verified: r.verified })
  }
  /** merge into the latest answers (never from a possibly stale render) */
  const mark: Mark = async (extra, patch = {}) => save({ ...patch, answers: { ...stRef.current!.answers, ...extra } })
  const reset = async (ids: string[]) => {
    const a = { ...stRef.current!.answers }
    for (const i of ids) delete a[i]
    await save({ answers: a })
  }

  if (!st) return null
  const step = Math.min(st.step, secs.length - 1)
  const sec = secs[step]
  const go = (i: number) => { save({ step: Math.max(0, Math.min(secs.length - 1, i)) }); window.scrollTo(0, 0) }
  const done = (s: Sec, i: number) => secDone(lesson, s, i, st)

  return (
    <div className="min-h-screen pb-28">
      <header className="safe-top sticky top-0 z-20 border-b border-line/60 bg-paper/95 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 pt-3">
          <div className="flex items-center gap-2">
            <button onClick={() => nav('/course')} className="text-sm text-accent" aria-label="Закрыть урок">✕</button>
            <p className="min-w-0 flex-1 truncate text-center text-sm font-medium">Урок {lesson.n} · {lesson.title}</p>
            <span className="text-xs text-mute">{step + 1}/{secs.length}</span>
          </div>
          <Bar className="mt-2" value={(step + 1) / secs.length} color={LANG_META[lang].color} />
          <div ref={tocRef} className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-2">
            {secs.map((s, i) => (
              <button key={i} data-cur={i === step ? '1' : '0'} onClick={() => go(i)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs ${i === step ? 'border-accent bg-accent text-white' : done(s, i) ? 'border-good/40 bg-good/10 text-ink' : 'border-line text-mute'}`}>
                {done(s, i) && i !== step ? '✓ ' : ''}{s.label}
              </button>
            ))}
          </div>
        </div>
      </header>
      <Page className="space-y-4">
        <SectionView key={step} sec={sec} lesson={lesson} st={st} answer={answer} reset={reset} mark={mark} goNext={async () => { await mark({ [`__s${step}`]: { ok: 1, given: '' } }); go(step + 1) }} />
      </Page>
      {sec.kind !== 'finish' && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl gap-2 px-4 py-3">
            <Btn variant="ghost" disabled={step === 0} onClick={() => go(step - 1)}>Назад</Btn>
            <Btn className="flex-1" onClick={async () => { await mark({ [`__s${step}`]: { ok: 1, given: '' } }); go(step + 1) }}>Дальше: {secs[step + 1]?.label}</Btn>
          </div>
        </div>
      )}
    </div>
  )
}

function exOf(l: CourseLesson, s: Sec): Ex[] {
  switch (s.kind) {
    case 'dialogue': return l.listen
    case 'grammar': return l.grammar[s.gi!].ex
    case 'reading': return l.reading?.ex ?? []
    case 'check': return l.check
    default: return []
  }
}

function secDone(l: CourseLesson, s: Sec, i: number, st: LessonState) {
  if (s.kind === 'check') return st.answers['__check'] !== undefined
  if (s.kind === 'finish') return st.status === 'done'
  const ex = exOf(l, s)
  if (ex.length) return ex.every((e) => st.answers[e.id] !== undefined)
  // a section without tasks counts as done once the learner moved on from it with «Дальше»
  return st.answers[`__s${i}`] !== undefined
}

type Answer = (ex: Ex, r: ExResult, topicId: string) => Promise<void>
type Mark = (extra: LessonState['answers'], patch?: Partial<LessonState>) => Promise<void>

function SectionView({ sec, lesson, st, answer, reset, mark, goNext }: { sec: Sec; lesson: CourseLesson; st: LessonState; answer: Answer; reset: (ids: string[]) => Promise<void>; mark: Mark; goNext: () => void }) {
  const lang = lesson.lang
  const rtl = LANG_META[lang].dir === 'rtl'
  const [showTr, setShowTr] = useState(false)
  const topic = lesson.covers[sec.gi ?? 0] ?? lesson.covers[0]

  switch (sec.kind) {
    case 'start':
      return (
        <>
          <Card className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">{cefrLabel(lesson.level)} · урок {lesson.n}</p>
            <h1 className="font-serif text-2xl leading-tight">{lesson.title}</h1>
            <p className={`text-lg text-mute ${rtl ? 'ar text-right' : ''}`} dir={rtl ? 'rtl' : undefined}>{lesson.titleT}</p>
            <Md text={lesson.intro} />
          </Card>
          <Card>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">В этом уроке ты научишься</p>
            <ul className="list-disc space-y-1 pl-5">{lesson.goals.map((g, i) => <li key={i}>{g}</li>)}</ul>
          </Card>
          <p className="text-xs text-mute">Урок идёт по разделам, как в учебнике. Переключаться можно в любой момент — прогресс сохраняется. Урок засчитывается после раздела «Проверь себя» (от {Math.round(PASS * 100)}%).</p>
        </>
      )
    case 'words': return <WordsSection lesson={lesson} st={st} mark={mark} />
    case 'dialogue':
      return (
        <>
          <Card className="space-y-3">
            <div className="flex items-center gap-2"><p className="flex-1 font-medium">{lesson.dialogue.title}</p><Btn variant="soft" onClick={async () => { for (const l of lesson.dialogue.lines) await speak(l.t, lang) }}>▶︎ Весь диалог</Btn></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} /> Перевод</label>
            {lesson.dialogue.lines.map((l, i) => (
              <div key={i} className={`rounded-2xl px-3 py-2 ${i % 2 ? 'ml-6 bg-accent-soft' : 'mr-6 bg-line/40'}`}>
                <p className="text-xs text-mute">{l.who}</p>
                <div className="flex items-start gap-2" dir={rtl ? 'rtl' : undefined}>
                  <p className={`flex-1 ${rtl ? 'ar text-lg' : ''}`}><WordText text={l.t} lang={lang} /></p>
                  <button onClick={() => speak(l.t, lang)} className="text-sm text-accent" aria-label="Прослушать">▶︎</button>
                </div>
                {showTr && <p className="text-sm text-mute">{l.tr}</p>}
              </div>
            ))}
          </Card>
          {!!lesson.listen.length && <ExerciseSet title="Понял(а) ли ты диалог?" items={lesson.listen} lesson={lesson} st={st} topicId={topic} answer={answer} reset={reset} />}
        </>
      )
    case 'grammar': {
      const g = lesson.grammar[sec.gi!]
      return (
        <>
          <Card><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">Грамматика</p><h2 className="mb-2 text-xl font-semibold">{g.title}</h2><Md text={g.md} /></Card>
          <ExerciseSet title="Тренируем" items={g.ex} lesson={lesson} st={st} topicId={topic} answer={answer} reset={reset} />
        </>
      )
    }
    case 'phrases':
      return (
        <Card className="space-y-1">
          <p className="mb-1 text-sm text-mute">Готовые фразы для этой ситуации. Послушай и повтори вслух каждую.</p>
          {lesson.phrases.map((p, i) => (
            <div key={i} className="flex items-start gap-3 border-b border-line/60 py-2 last:border-0">
              <button onClick={() => speak(p.t, lang)} className="mt-0.5 rounded-full bg-accent-soft px-2 text-accent" aria-label="Прослушать">▶︎</button>
              <div className="min-w-0 flex-1"><p className={rtl ? 'ar text-right text-lg' : ''} dir={rtl ? 'rtl' : undefined}><WordText text={p.t} lang={lang} /></p><p className="text-sm text-mute">{p.tr}</p></div>
            </div>
          ))}
        </Card>
      )
    case 'reading': {
      const r = lesson.reading!
      return (
        <>
          <Card className="space-y-3">
            <div className="flex items-center gap-2"><p className="flex-1 font-medium">{r.title}</p><Btn variant="soft" onClick={() => speak(r.text, lang)}>▶︎ Слушать</Btn></div>
            <div className={`whitespace-pre-line leading-relaxed ${rtl ? 'ar text-right text-lg' : ''}`} dir={rtl ? 'rtl' : undefined}><WordText text={r.text} lang={lang} /></div>
            <p className="text-xs text-mute">Нажми на незнакомое слово — откроется словарь.</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} /> Перевод</label>
            {showTr && <p className="whitespace-pre-line text-sm text-mute">{r.tr}</p>}
          </Card>
          <ExerciseSet title="Вопросы к тексту" items={r.ex} lesson={lesson} st={st} topicId={topic} answer={answer} reset={reset} />
        </>
      )
    }
    case 'pron':
      return (
        <Card className="space-y-3">
          <Md text={lesson.pron!.md} />
          <p className="text-sm text-mute">Послушай и повтори:</p>
          {lesson.pron!.say.map((x, i) => (
            <button key={i} onClick={() => speak(x, lang)} className={`flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left ${rtl ? 'ar text-lg' : ''}`} dir={rtl ? 'rtl' : undefined}>
              <span className="text-accent">▶︎</span><span className="flex-1">{x}</span>
            </button>
          ))}
          <Btn variant="ghost" onClick={async () => { for (const x of lesson.pron!.say) await speak(x, lang, 0.8) }}>▶︎ Всё подряд медленно</Btn>
        </Card>
      )
    case 'culture': return <Card><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">Страна и люди</p><Md text={lesson.culture!} /></Card>
    case 'live': return (
      <>
        <LiveSection lesson={lesson} />
        <ExerciseSet title="Проверь себя: живой язык" items={lesson.live!.ex} lesson={lesson} st={st} topicId={topic} answer={answer} reset={reset} />
      </>
    )
    case 'speak': return <SpeakWrite lesson={lesson} />
    case 'check': return <CheckSection lesson={lesson} st={st} answer={answer} reset={reset} mark={mark} goNext={goNext} />
    case 'finish': return <FinishSection lesson={lesson} st={st} />
  }
}

function WordsSection({ lesson, st, mark }: { lesson: CourseLesson; st: LessonState; mark: Mark }) {
  const lang = lesson.lang
  const rtl = LANG_META[lang].dir === 'rtl'
  const [hide, setHide] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const added = st.answers['__words'] !== undefined
  const autoSetting = useLiveQuery(() => getSetting<boolean>(wordsAutoKey(lang), wordsAutoDefault(lang)), [lang])
  const inDict = useLiveQuery(async () => new Set((await db.words.where('lang').equals(lang).filter((w) => !w.deleted).toArray()).map((w) => normKey(lang, w.lemma))), [lang], new Set<string>())
  const lemmaOf = (v: CourseLesson['words'][number]['items'][number]) => v.w.replace(/,.*$/, '').trim()
  const addOne = (v: CourseLesson['words'][number]['items'][number], source: 'lesson' | 'manual') =>
    saveWord(lang, { lemma: lemmaOf(v), pos: v.pos, translit: v.translit, senses: [{ id: 's1', meaning: v.tr, frequent: true, register: v.note, examples: v.ex ? [{ t: v.ex, tr: v.exTr ?? '' }] : [] }] }, source, [`${cefrLabel(lesson.level)} · урок ${lesson.n}`])
  const all = lesson.words.flatMap((g) => g.items)
  const missing = all.filter((v) => !inDict.has(normKey(lang, lemmaOf(v))))
  useEffect(() => {
    if (added || autoSetting !== true) return
    ;(async () => {
      for (const v of all) await addOne(v, 'lesson')
      await mark({ __words: { ok: 1, given: String(Date.now()) } })
    })().catch(() => {})
  }, [autoSetting]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 text-sm"><input type="checkbox" checked={hide} onChange={(e) => { setHide(e.target.checked); setOpen({}) }} /> Проверить себя: скрыть перевод</label>
        <Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={async () => { for (const g of lesson.words) for (const v of g.items) await speak(v.w.replace(/,.*$/, ''), lang) }}>▶︎ Все</Btn>
      </div>
      <Card className="flex items-center gap-3 !py-2.5">
        <span className="min-w-0 flex-1 text-sm">
          {missing.length ? <>В словаре для повторения {all.length - missing.length} из {all.length}. Нажми <b>+</b> у слова, чтобы добавить.</> : <>Все слова урока в словаре и в повторении ✓</>}
          <span className="mt-1 block text-xs text-mute">Вместе со словом в повторение попадут и слова из его карточки: однокоренные, синонимы, антонимы, выражения.</span>
          <label className="mt-1 flex items-center gap-2 text-xs text-mute"><input type="checkbox" checked={autoSetting === true} onChange={(e) => setSetting(wordsAutoKey(lang), e.target.checked)} /> добавлять слова уроков автоматически</label>
        </span>
        {!!missing.length && <Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={async () => { for (const v of missing) await addOne(v, 'manual') }}>+ Все</Btn>}
      </Card>
      {lesson.words.map((g, gi) => (
        <Card key={gi} className="!p-0">
          <p className="px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-mute">{g.title}</p>
          <div className="divide-y divide-line/70">
            {g.items.map((v, i) => {
              const k = `${gi}.${i}`
              const shown = !hide || open[k]
              return (
                <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                  <button onClick={() => speak(v.w.replace(/,.*$/, ''), lang)} className="mt-0.5 rounded-full bg-accent-soft px-2 text-accent" aria-label="Прослушать">▶︎</button>
                  <button className="min-w-0 flex-1 text-left" onClick={() => setOpen({ ...open, [k]: !open[k] })}>
                    <p dir={rtl ? 'rtl' : undefined} className={rtl ? 'ar text-right text-xl' : 'font-medium'}>{v.w}</p>
                    {v.translit && <p className="text-sm italic text-mute">{v.translit}</p>}
                    {shown ? <p className="text-mute">{v.tr}{v.note ? <span className="text-xs"> · {v.note}</span> : null}</p> : <p className="text-sm text-accent">показать перевод</p>}
                  </button>
                  {inDict.has(normKey(lang, lemmaOf(v)))
                    ? <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-good/15 text-good" title="В словаре">✓</span>
                    : <button onClick={() => addOne(v, 'manual')} className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-lg leading-none text-paper" aria-label="Добавить в словарь">+</button>}
                </div>
              )
            })}
          </div>
        </Card>
      ))}
      <Note tone="good">{added ? 'Слова урока добавлены в интервальное повторение — они будут возвращаться в разделе «Повторение».' : 'Добавляю слова урока в повторение…'}</Note>
    </>
  )
}

function ExerciseSet({ title, items, lesson, st, topicId, answer, reset, onComplete, examMode = false }: { title: string; items: Ex[]; lesson: CourseLesson; st: LessonState; topicId: string; answer: Answer; reset: (ids: string[]) => Promise<void>; onComplete?: (score: number) => void; examMode?: boolean }) {
  const idx = items.findIndex((e) => st.answers[e.id] === undefined)
  const doneN = idx === -1 ? items.length : idx
  if (!items.length) return null
  if (idx === -1) {
    const score = items.reduce((a, e) => a + (st.answers[e.id]?.ok ?? 0), 0) / items.length
    return (
      <Card className="space-y-2">
        <p className="font-medium">{title}: {Math.round(score * 100)}%</p>
        <Bar value={score} />
        <p className="text-sm text-mute">{score >= 0.8 ? 'Отлично, можно идти дальше.' : 'Ошибки сохранены в «Мои ошибки» — они вернутся в тренировке. Можно пройти задания ещё раз.'}</p>
        <Btn variant="ghost" onClick={() => reset(items.map((e) => e.id))}>Пройти задания заново</Btn>
      </Card>
    )
  }
  const ex = items[idx]
  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2"><p className="flex-1 font-medium">{title}</p><span className="text-xs text-mute">{doneN + 1} из {items.length}</span></div>
      <Bar value={doneN / items.length} />
      <Exercise key={ex.id} ex={ex} lang={lesson.lang} topicId={topicId} examMode={examMode} onDone={async (r) => {
        await answer(ex, r, topicId)
        if (idx === items.length - 1 && onComplete) {
          const all = items.map((e) => (e.id === ex.id ? r.score : st.answers[e.id]?.ok ?? 0))
          onComplete(all.reduce((a, b) => a + b, 0) / items.length)
        }
      }} />
    </Card>
  )
}

function SpeakWrite({ lesson }: { lesson: CourseLesson }) {
  const [ai, setAi] = useState(false)
  const [spoken, setSpoken] = useState<Record<number, boolean>>({})
  const [written, setWritten] = useState(false)
  const [model, setModel] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  return (
    <>
      <Card className="space-y-4">
        <p className="font-medium">Говорим</p>
        <p className="text-sm text-mute">Ответь вслух полными предложениями. {ai ? 'Запись разберёт AI: ошибки, произношение, беглость.' : 'Запиши себя и послушай — без AI оценка по самопроверке.'}</p>
        {lesson.speaking.map((q, i) => (
          <SpeakEx key={i} lang={lesson.lang} prompt={q} aiOk={ai} done={!!spoken[i]} onGraded={async (score, _t, v) => {
            setSpoken({ ...spoken, [i]: true })
            await recordAttempt({ lang: lesson.lang, topicId: lesson.covers[0], lessonId: lesson.id, exType: 'speak', skill: 'speaking', stage: 5, score, hint: false, ms: 0, at: Date.now(), verified: v })
          }} />
        ))}
      </Card>
      <Card className="space-y-3">
        <p className="font-medium">Пишем</p>
        <WriteEx lang={lesson.lang} prompt={lesson.writing.prompt} minWords={lesson.writing.minWords} aiOk={ai} done={written} onGraded={async (score, _t, v) => {
          setWritten(true)
          await recordAttempt({ lang: lesson.lang, topicId: lesson.covers[0], lessonId: lesson.id, exType: 'write', skill: 'writing', stage: 5, score, hint: false, ms: 0, at: Date.now(), verified: v })
        }} />
        {lesson.writing.model && (model
          ? <div className="rounded-xl bg-line/40 p-3"><p className="text-xs text-mute">Пример ответа</p><p className={`whitespace-pre-line ${LANG_META[lesson.lang].dir === 'rtl' ? 'ar text-right text-lg' : ''}`} dir={LANG_META[lesson.lang].dir === 'rtl' ? 'rtl' : undefined}>{lesson.writing.model}</p></div>
          : <Btn variant="ghost" onClick={() => setModel(true)}>Показать пример ответа</Btn>)}
      </Card>
    </>
  )
}

function CheckSection({ lesson, st, answer, reset, mark, goNext }: { lesson: CourseLesson; st: LessonState; answer: Answer; reset: (ids: string[]) => Promise<void>; mark: Mark; goNext: () => void }) {
  const result = st.answers['__check']?.ok
  const finish = async (score: number) => {
    if (score >= PASS) await recordCourseLessonPass(lesson.lang, lesson.covers, score)
    else for (const t of lesson.covers) await recordExam(lesson.lang, t, score)
    const best = Math.max(score, st.answers['__best']?.ok ?? 0)
    await mark({ __check: { ok: score, given: String(Date.now()) }, __best: { ok: best, given: '' } },
      score >= PASS ? { status: 'done', minutes: Math.round((Date.now() - st.startedAt) / 60000) } : {})
  }
  if (result !== undefined && lesson.check.every((e) => st.answers[e.id] !== undefined)) {
    const ok = result >= PASS
    return (
      <Card className="space-y-3">
        <p className="text-3xl font-semibold">{Math.round(result * 100)}%</p>
        <Note tone={ok ? 'good' : 'warn'}>{ok ? 'Урок пройден! Через несколько дней приложение предложит короткую отсроченную проверку — так материал закрепится надолго.' : `Пока ниже ${Math.round(PASS * 100)}%. Вернись к разделам с ошибками (они отмечены не галочкой) и пройди проверку ещё раз.`}</Note>
        <div className="flex gap-2">
          <Btn variant="ghost" onClick={async () => { await reset([...lesson.check.map((e) => e.id), '__check']) }}>Пройти заново</Btn>
          {ok && <Btn className="flex-1" onClick={goNext}>К итогам урока</Btn>}
        </div>
      </Card>
    )
  }
  return (
    <>
      <p className="text-sm text-mute">{lesson.check.length} заданий по всему уроку, без подсказок. Нужно от {Math.round(PASS * 100)}%.</p>
      <ExerciseSet title="Проверь себя" items={lesson.check} lesson={lesson} st={st} topicId={lesson.covers[0]} answer={answer} reset={reset} onComplete={finish} examMode />
    </>
  )
}

function FinishSection({ lesson, st }: { lesson: CourseLesson; st: LessonState }) {
  const nav = useNavigate()
  const next = nextCourseLesson(lesson)
  const best = st.answers['__best']?.ok
  return (
    <>
      <Card className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-mute">Теперь ты умеешь</p>
        <ul className="space-y-1">{lesson.goals.map((g, i) => <li key={i} className="flex gap-2"><span className="text-good">✓</span><span>{g}</span></li>)}</ul>
        {best !== undefined && <p className="text-sm text-mute">Лучший результат проверки: {Math.round(best * 100)}%</p>}
        {st.status !== 'done' && <Note tone="warn">Урок ещё не засчитан: пройди «Проверь себя» на {Math.round(PASS * 100)}% и выше.</Note>}
      </Card>
      <Card>
        <div className="mb-2 flex items-center gap-2"><p className="flex-1 text-xs font-semibold uppercase tracking-wide text-mute">Шпаргалка урока</p><FavButton lang={lesson.lang} refId={lesson.id} /><Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={() => exportMd(lesson.summary, `${lesson.title}.md`)}>.md</Btn></div>
        <Md text={lesson.summary} />
      </Card>
      <div className="flex gap-2">
        <Btn variant="ghost" onClick={() => nav('/course')}>К урокам</Btn>
        {next && <Btn className="flex-1" onClick={() => nav(`/course/${next.id}`)}>Урок {next.n}: {next.title}</Btn>}
      </div>
    </>
  )
}

export type { Lang }

/** «Живой язык»: phrasal verbs, colloquial and modern words with where people say them; each can go to the dictionary. */
function LiveSection({ lesson }: { lesson: CourseLesson }) {
  const lang = lesson.lang
  const rtl = LANG_META[lang].dir === 'rtl'
  const live = lesson.live!
  const inDict = useLiveQuery(async () => new Set((await db.words.where('lang').equals(lang).filter((w) => !w.deleted).toArray()).map((w) => normKey(lang, w.lemma))), [lang], new Set<string>())
  const lemmaOf = (w: string) => w.replace(/^(.+?) \/ .*$/, '$1').trim()
  return (
    <Card className="!p-0">
      <div className="space-y-1 px-4 pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-mute">Живой язык</p>
        <p className="text-sm">{live.intro}</p>
      </div>
      <div className="mt-2 divide-y divide-line/70">
        {live.items.map((v, i) => {
          const added = inDict.has(normKey(lang, lemmaOf(v.w)))
          return (
            <div key={i} className="flex items-start gap-3 px-4 py-2.5">
              <button onClick={() => speak(lemmaOf(v.w), lang)} className="mt-0.5 rounded-full bg-accent-soft px-2 text-accent" aria-label="Прослушать">▶︎</button>
              <div className="min-w-0 flex-1">
                <p dir={rtl ? 'rtl' : undefined} className={rtl ? 'ar text-right text-xl' : 'font-medium'}>{v.w}</p>
                {v.translit && <p className="text-sm italic text-mute">{v.translit}</p>}
                <p className="text-mute">{v.tr}</p>
                {v.note && <span className="mt-1 inline-block rounded-full bg-line/60 px-2 py-0.5 text-[11px] text-mute">{v.note}</span>}
                {v.ex && <p className="mt-1 text-sm"><button className="mr-1 text-accent" onClick={() => speak(v.ex!, lang)}>▶︎</button><span dir={rtl ? 'rtl' : undefined}>{v.ex}</span><span className="block text-xs text-mute">{v.exTr}</span></p>}
              </div>
              {added
                ? <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-good/15 text-good" title="В словаре">✓</span>
                : <button onClick={() => saveWord(lang, { lemma: lemmaOf(v.w), translit: v.translit, senses: [{ id: 's1', meaning: v.tr, frequent: true, register: v.note, examples: v.ex ? [{ t: v.ex, tr: v.exTr ?? '' }] : [] }] }, 'manual', ['живой язык', `${cefrLabel(lesson.level)} · урок ${lesson.n}`])} className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-lg leading-none text-paper" aria-label="Добавить в словарь">+</button>}
            </div>
          )
        })}
      </div>
    </Card>
  )
}
