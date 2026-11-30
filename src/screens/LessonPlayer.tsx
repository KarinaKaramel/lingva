import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, now, type LessonState } from '../core/db'
import type { Exercise as Ex, Lesson } from '../core/types'
import { LANG_META } from '../content/languages'
import { topicById } from '../content'
import { useSession } from '../core/app'
import { aiAvailable } from '../ai/client'
import { evaluateFeynman, type FeynmanEval } from '../ai/prompts'
import { exercisesFor, lessonById, stepsFor, STEP_LABEL, type Duration } from '../learning/lessons'
import { markErrorFixed, recordAttempt } from '../learning/progress'
import { speak } from '../voice/voice'
import { Bar, Btn, Card, Note, Page, Spinner } from '../ui/kit'
import { Md } from '../ui/Md'
import { Exercise, SpeakEx, WriteEx } from '../ui/Exercise'
import { ExamRunner } from '../ui/ExamRunner'
import { WordText, saveWord } from '../ui/words'
import { FavButton, exportMd } from './Cheatsheets'

export default function LessonPlayer() {
  const { id = '' } = useParams()
  const [sp] = useSearchParams()
  const [lesson, setLesson] = useState<Lesson | null | undefined>(undefined)
  useEffect(() => { lessonById(decodeURIComponent(id)).then((l) => setLesson(l ?? null)) }, [id])
  if (lesson === undefined) return <Page><Spinner /></Page>
  if (lesson === null) return <Page><Note tone="bad">Урок не найден.</Note></Page>
  return <Player lesson={lesson} duration={(Number(sp.get('d')) || 30) as Duration} />
}

function Player({ lesson, duration }: { lesson: Lesson; duration: Duration }) {
  const nav = useNavigate()
  const lang = lesson.lang
  useSession(lang, duration === 120 ? 'intensive' : 'lesson')
  const sid = `${lang}|${lesson.id}`
  const [st, setSt] = useState<LessonState | null>(null)

  useEffect(() => {
    db.lessonStates.get(sid).then((saved) => {
      const fresh: LessonState = { id: sid, lang, lessonId: lesson.id, version: lesson.version, step: 0, exIdx: 0, duration, answers: {}, status: 'in_progress', startedAt: now(), updatedAt: now() }
      // a changed lesson version restarts an unfinished lesson; finished lessons keep their result in topic progress
      setSt(saved && saved.status === 'in_progress' && saved.version === lesson.version ? saved : fresh)
    })
  }, [sid]) // eslint-disable-line react-hooks/exhaustive-deps

  const steps = useMemo(() => stepsFor(lesson, (st?.duration as Duration) ?? duration), [lesson, st?.duration, duration])
  const save = async (patch: Partial<LessonState>) => {
    const n = { ...st!, ...patch, updatedAt: now() }
    setSt(n)
    await db.lessonStates.put(n)
  }
  if (!st) return <Page><Spinner /></Page>
  const step = steps[Math.min(st.step, steps.length - 1)]
  const go = (d: number) => { save({ step: Math.max(0, Math.min(steps.length - 1, st.step + d)) }); window.scrollTo(0, 0) }

  return (
    <div className="min-h-screen">
      <header className="safe-top sticky top-0 z-20 border-b border-line/60 bg-paper/90 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 py-3">
          <div className="flex items-center gap-2">
            <button onClick={() => { save({}); nav(`/topic/${lesson.topicId}`) }} className="text-sm text-accent">Пауза</button>
            <p className="min-w-0 flex-1 truncate text-center text-sm font-medium">{STEP_LABEL[step]}</p>
            <span className="text-xs text-mute">{st.step + 1}/{steps.length}</span>
          </div>
          <Bar className="mt-2" value={(st.step + 1) / steps.length} color={LANG_META[lang].color} />
        </div>
      </header>
      <Page className="space-y-4">
        <StepView key={step} step={step} lesson={lesson} st={st} save={save} duration={(st.duration as Duration) ?? duration} next={() => go(1)} />
        {!['exercises', 'exam', 'plan'].includes(step) && (
          <div className="flex gap-2 pt-2">
            <Btn variant="ghost" disabled={st.step === 0} onClick={() => go(-1)}>Назад</Btn>
            <Btn className="flex-1" onClick={() => go(1)}>Дальше</Btn>
          </div>
        )}
      </Page>
    </div>
  )
}

function StepView({ step, lesson, st, save, duration, next }: { step: string; lesson: Lesson; st: LessonState; save: (p: Partial<LessonState>) => Promise<void>; duration: Duration; next: () => void }) {
  const lang = lesson.lang
  const nav = useNavigate()
  const [showTr, setShowTr] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const rtl = LANG_META[lang].dir === 'rtl'

  switch (step) {
    case 'goal':
      return (
        <Card className="space-y-3">
          <h1 className="font-serif text-2xl">{lesson.title}</h1>
          <p>{lesson.goal}</p>
          <div><p className="text-xs font-semibold uppercase text-mute">После урока</p><ul className="mt-1 list-disc pl-5">{lesson.outcome.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
          {lesson.source === 'ai' && <Note tone="warn">Урок составлен AI по утверждённой теме программы. Если заметишь неточность — отметь её на шаге «Шпаргалка».</Note>}
          <p className="text-xs text-mute">Тема засчитывается не за прочтение, а за экзамен и отсроченную проверку.</p>
        </Card>
      )
    case 'review':
      return (
        <Card className="space-y-3">
          <p>Сначала попробуй вспомнить сама — это активное воспроизведение, оно укрепляет память сильнее перечитывания.</p>
          {revealed ? <Md text={lesson.review!} /> : <Btn variant="soft" onClick={() => setRevealed(true)}>Показать, что нужно вспомнить</Btn>}
        </Card>
      )
    case 'intro': return <Card><Md text={lesson.intro} /></Card>
    case 'grammar': return <Card><Md text={lesson.grammar} /></Card>
    case 'vocab':
      return (
        <Card className="space-y-3">
          <div className="divide-y divide-line/70">
            {lesson.vocab.map((v, i) => (
              <div key={i} className="flex items-start gap-3 py-2.5">
                <button onClick={() => speak(v.w.replace(/,.*$/, ''), lang)} className="mt-0.5 rounded-full bg-accent-soft px-2 text-accent">▶︎</button>
                <div className="min-w-0 flex-1">
                  <p><WordText text={v.w} lang={lang} className="font-medium" /> {v.translit && <span className="text-sm italic text-mute">{v.translit}</span>} <span className="text-mute">— {v.tr}</span></p>
                  {v.note && <p className="text-xs text-mute">{v.note}</p>}
                  {v.ex && <p className="text-sm"><WordText text={v.ex} lang={lang} /> {v.exTr && <span className="text-mute">— {v.exTr}</span>}</p>}
                </div>
              </div>
            ))}
          </div>
          <AddAllWords lesson={lesson} />
        </Card>
      )
    case 'examples':
      return (
        <Card className="space-y-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} /> Показывать перевод</label>
          {lesson.examples.map((e, i) => (
            <div key={i} className="border-b border-line/60 pb-2 last:border-0">
              <div className="flex gap-2"><button onClick={() => speak(e.t, lang)} className="text-accent">▶︎</button><p className="flex-1"><WordText text={e.t} lang={lang} /></p></div>
              {showTr && <p className="text-sm text-mute">{e.tr}</p>}
              {e.note && <p className="text-xs text-accent">{e.note}</p>}
            </div>
          ))}
        </Card>
      )
    case 'dialogue': {
      const d = lesson.dialogue!
      return (
        <Card className="space-y-3">
          <div className="flex items-center gap-2"><p className="flex-1 font-medium">{d.title}</p><Btn variant="soft" onClick={async () => { for (const l of d.lines) await speak(l.t, lang) }}>▶︎ Весь диалог</Btn></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} /> Перевод</label>
          {d.lines.map((l, i) => (
            <div key={i} className={`rounded-2xl px-3 py-2 ${i % 2 ? 'ml-8 bg-accent-soft' : 'mr-8 bg-line/40'}`} dir={rtl ? 'rtl' : undefined}>
              <p className="text-xs text-mute">{l.who}</p>
              <p onDoubleClick={() => speak(l.t, lang)}><WordText text={l.t} lang={lang} /> <button onClick={() => speak(l.t, lang)} className="text-xs text-accent">▶︎</button></p>
              {showTr && <p className="text-sm text-mute" dir="ltr">{l.tr}</p>}
            </div>
          ))}
        </Card>
      )
    }
    case 'exercises': return <ExerciseStep lesson={lesson} st={st} save={save} duration={duration} next={next} />
    case 'speaking':
      return (
        <Card className="space-y-4">
          <p className="text-sm text-mute">Ответь вслух на 1–2 вопроса. Если подключён AI, запись разберут: ошибки, произношение, беглость.</p>
          {lesson.speaking.slice(0, duration >= 60 ? 3 : 1).map((q, i) => <SpeakBlock key={i} lesson={lesson} q={q} />)}
        </Card>
      )
    case 'writing': return <WritingStep lesson={lesson} />
    case 'exam':
      return <ExamRunner lesson={lesson} lang={lang} mode="exam" onFinish={next} />
    case 'errors': return <ErrorsStep lesson={lesson} since={st.startedAt} />
    case 'feynman': return <FeynmanStep lesson={lesson} />
    case 'cheatsheet':
      return (
        <Card>
          <div className="mb-2 flex items-center gap-2"><p className="flex-1 text-xs font-semibold uppercase text-mute">Шпаргалка · 5 минут на повтор</p><FavButton lang={lang} refId={lesson.id} /><Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={() => exportMd(lesson.cheatsheet, `${lesson.title}.md`)}>.md</Btn><Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={() => window.print()}>PDF</Btn></div>
          <Md text={lesson.cheatsheet} />
          <ReportIssue lesson={lesson} />
        </Card>
      )
    case 'plan':
      return <PlanStep lesson={lesson} st={st} save={save} onExit={() => nav(`/topic/${lesson.topicId}`)} />
  }
  return null
}

function AddAllWords({ lesson }: { lesson: Lesson }) {
  const [n, setN] = useState<number | null>(null)
  return n !== null ? <Note tone="good">Добавлено в словарь и на интервальное повторение: {n}</Note> : (
    <Btn variant="soft" onClick={async () => {
      for (const v of lesson.vocab) {
        const lemma = v.w.replace(/,.*$/, '').trim()
        await saveWord(lesson.lang, { lemma, pos: v.pos, translit: v.translit, senses: [{ id: 's1', meaning: v.tr, frequent: true, register: v.note, examples: v.ex ? [{ t: v.ex, tr: v.exTr ?? '' }] : [] }] }, 'lesson', [topicById(lesson.topicId)?.title ?? 'урок'])
      }
      setN(lesson.vocab.length)
    }}>Добавить все слова в повторение</Btn>
  )
}

function ExerciseStep({ lesson, st, save, duration, next }: { lesson: Lesson; st: LessonState; save: (p: Partial<LessonState>) => Promise<void>; duration: Duration; next: () => void }) {
  const list = exercisesFor(lesson, duration)
  const i = Math.min(st.exIdx ?? 0, list.length)
  if (i >= list.length) {
    const vals = list.map((e) => st.answers[e.id]?.ok ?? 0)
    const acc = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length)
    return (
      <Card className="space-y-3">
        <p className="text-lg font-medium">Практика завершена: {Math.round(acc * 100)}%</p>
        <p className="text-sm text-mute">Ошибки сохранены и вернутся в «Работе над ошибками» и тренировке слабых мест.</p>
        <div className="flex gap-2"><Btn variant="ghost" onClick={() => save({ exIdx: 0 })}>Пройти ещё раз</Btn><Btn className="flex-1" onClick={next}>Дальше</Btn></div>
      </Card>
    )
  }
  const ex: Ex = list[i]
  return (
    <Card>
      <p className="mb-3 text-xs text-mute">Упражнение {i + 1} из {list.length}{ex.stage ? ` · стадия ${ex.stage}` : ''}</p>
      <Exercise key={ex.id} ex={ex} lang={lesson.lang} topicId={lesson.topicId} onDone={async (r) => {
        await recordAttempt({ lang: lesson.lang, topicId: lesson.topicId, lessonId: lesson.id, exType: ex.t, skill: ex.skill, stage: ex.stage, score: r.score, hint: r.hint, ms: r.ms, at: Date.now(), verified: r.verified })
        await save({ exIdx: i + 1, answers: { ...st.answers, [ex.id]: { ok: r.score, given: r.given } } })
      }} />
    </Card>
  )
}

function SpeakBlock({ lesson, q }: { lesson: Lesson; q: string }) {
  const [ai, setAi] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  return (
    <div className="space-y-2 border-b border-line/60 pb-3 last:border-0">
      <div className="flex gap-2"><button onClick={() => speak(q, lesson.lang)} className="text-accent">▶︎</button><p className="font-medium"><WordText text={q} lang={lesson.lang} /></p></div>
      <SpeakEx lang={lesson.lang} prompt={q} aiOk={ai} done={done} onGraded={async (score, _t, v) => { setDone(true); await recordAttempt({ lang: lesson.lang, topicId: lesson.topicId, exType: 'speak', skill: 'speaking', stage: 5, score, hint: false, ms: 0, at: Date.now(), verified: v }) }} />
    </div>
  )
}

function WritingStep({ lesson }: { lesson: Lesson }) {
  const [ai, setAi] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  const w = lesson.writing!
  return (
    <Card className="space-y-2">
      <p className="font-medium">{w.prompt}</p>
      <WriteEx lang={lesson.lang} prompt={w.prompt} minWords={w.minWords} aiOk={ai} done={done} onGraded={async (score, text, v) => {
        setDone(true)
        await db.writings.put({ id: crypto.randomUUID(), lang: lesson.lang, prompt: w.prompt, text, at: now(), updatedAt: now() })
        await recordAttempt({ lang: lesson.lang, topicId: lesson.topicId, exType: 'write', skill: 'writing', stage: 5, score, hint: false, ms: 0, at: Date.now(), verified: v })
      }} />
    </Card>
  )
}

function ErrorsStep({ lesson, since }: { lesson: Lesson; since: number }) {
  const errs = useLiveQuery(() => db.errors.where('topicId').equals(lesson.topicId).filter((e) => e.lastAt >= since && !e.deleted).toArray(), [lesson.topicId, since], [])
  const [i, setI] = useState(0)
  if (!errs.length) return <Card><p>В этом уроке ошибок нет — отлично. Ошибки из других уроков тренируются в разделе «Мои ошибки».</p></Card>
  if (i >= errs.length) return <Card><p>Все ошибки урока проработаны. Каждая вернётся ещё раз, пока не будет решена правильно 3 раза подряд.</p></Card>
  const e = errs[i]
  return (
    <Card>
      <p className="mb-2 text-xs text-mute">Ошибка {i + 1} из {errs.length}. Твой ответ был: «{e.given}»</p>
      <Exercise key={e.id} ex={{ id: e.id, t: 'gap', q: e.prompt, a: [e.correct], why: e.explanation }} lang={lesson.lang} topicId={lesson.topicId} onDone={async (r) => { if (r.score >= 1) await markErrorFixed(e.id); setI(i + 1) }} />
    </Card>
  )
}

function FeynmanStep({ lesson }: { lesson: Lesson }) {
  const [text, setText] = useState('')
  const [q, setQ] = useState(lesson.feynman!)
  const [res, setRes] = useState<FeynmanEval | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ai, setAi] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  const topic = topicById(lesson.topicId)
  return (
    <Card className="space-y-3">
      <p className="font-medium">{q}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className="w-full rounded-xl border border-line bg-card p-3" placeholder="Объясни простыми словами, как другу…" />
      {ai ? (
        <Btn disabled={busy || text.trim().split(/\s+/).length < 8} onClick={async () => {
          setBusy(true); setErr('')
          try {
            const r = await evaluateFeynman(lesson.lang, topic?.title ?? lesson.title, q, text)
            setRes(r)
            await recordAttempt({ lang: lesson.lang, topicId: lesson.topicId, exType: 'feynman', skill: 'grammar', stage: 2, score: r.understood ? 1 : 0.5, hint: false, ms: 0, at: Date.now(), verified: 'ai' })
          } catch (e) { setErr((e as Error).message) }
          setBusy(false)
        }}>{busy ? 'Оцениваю…' : 'Оценить объяснение'}</Btn>
      ) : <Note>Без AI: сравни своё объяснение со шпаргалкой и проверь, упомянула ли ты «когда используется», «когда нет» и пример.</Note>}
      {err && <Note tone="bad">{err}</Note>}
      {res && (
        <div className="space-y-2 text-sm">
          <Note tone={res.understood ? 'good' : 'warn'}>{res.understood ? 'Понимание есть.' : 'Есть пробелы в понимании.'}</Note>
          {!!res.gaps.length && <div><b>Пробелы:</b><ul className="list-disc pl-5">{res.gaps.map((g, i) => <li key={i}>{g}</li>)}</ul></div>}
          <p><b>Проще:</b> {res.simpler}</p>
          <p><b>Пример:</b> {res.example}</p>
          {!res.understood && <Btn variant="soft" onClick={() => { setQ(res.followUp); setText(''); setRes(null) }}>Ответить на уточняющий вопрос</Btn>}
        </div>
      )}
    </Card>
  )
}

function ReportIssue({ lesson }: { lesson: Lesson }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  if (sent) return <p className="mt-3 text-xs text-good">Сообщение сохранено в «Настройки → Сообщения об ошибках в уроках».</p>
  return open ? (
    <div className="mt-3 space-y-2">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="w-full rounded-xl border border-line bg-card p-2 text-sm" placeholder="Что не так в уроке?" />
      <Btn variant="ghost" onClick={async () => { await db.aiCache.put({ id: crypto.randomUUID(), key: `report:${lesson.id}:${Date.now()}`, kind: 'report', data: { lessonId: lesson.id, version: lesson.version, text }, at: now(), updatedAt: now() }); setSent(true) }}>Сохранить</Btn>
    </div>
  ) : <button onClick={() => setOpen(true)} className="mt-3 text-xs text-mute underline">Сообщить об ошибке в уроке</button>
}

function PlanStep({ lesson, st, save, onExit }: { lesson: Lesson; st: LessonState; save: (p: Partial<LessonState>) => Promise<void>; onExit: () => void }) {
  const tp = useLiveQuery(() => db.topicProgress.get(`${lesson.lang}|${lesson.topicId}`), [lesson.topicId])
  const words = useLiveQuery(() => db.cards.where('lang').equals(lesson.lang).filter((c) => c.due > Date.now()).count(), [lesson.lang], 0)
  return (
    <Card className="space-y-3">
      <p className="text-lg font-medium">План повторения</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Слова урока — на интервальном повторении (FSRS): первое повторение в ближайшие сутки. Всего запланировано карточек: {words}.</li>
        <li>{tp?.examBest != null ? `Экзамен: ${Math.round(tp.examBest * 100)}%.` : 'Экзамен по теме ещё не сдан — без него тема не засчитывается.'}</li>
        <li>{tp?.retentionDue ? `Отсроченная проверка: ${new Date(tp.retentionDue).toLocaleDateString('ru-RU')}.` : 'Отсроченная проверка назначается после экзамена ≥ 80% — через 3 дня.'}</li>
        <li>Шпаргалку стоит перечитать завтра и через неделю (5 минут).</li>
      </ul>
      <Btn className="w-full" onClick={async () => { await save({ status: 'done', minutes: Math.round((Date.now() - st.startedAt) / 60000) }); onExit() }}>Завершить урок</Btn>
    </Card>
  )
}
