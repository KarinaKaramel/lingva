import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp, useSession } from '../core/app'
import { db, type LessonState } from '../core/db'
import type { Cefr, Lang } from '../core/types'
import { cefrLabel } from '../core/types'
import { COURSES, COURSE_BOOKS, COURSE_VERSION, REVIEW_EVERY, type CourseLesson } from '../content/course'
import { reviewId } from '../learning/dayPlan'
import { LANG_META } from '../content/languages'
import { recordAttempt, recordRetention } from '../learning/progress'
import { Bar, Btn, Card, Header, Note, Page, Pill } from '../ui/kit'
import { Exercise } from '../ui/Exercise'
import { LangSwitch } from '../ui/LangSwitch'
import { lessonStateId, PASS, sectionsOf } from './CoursePlayer'

export function courseStatus(l: CourseLesson, st?: LessonState) {
  if (!st) return { label: 'не начат', done: false, started: false, best: undefined as number | undefined, part: 0 }
  const best = st.answers['__best']?.ok
  const secs = sectionsOf(l).length
  return { label: st.status === 'done' ? 'пройден' : 'в процессе', done: st.status === 'done', started: true, best, part: Math.min(1, (st.step + 1) / secs) }
}

/** Next lesson to study in a language: first not passed. */
export function nextCourseFor(lang: Lang, states: LessonState[]) {
  return COURSES[lang].find((l) => states.find((s) => s.id === lessonStateId(l))?.status !== 'done')
}

export default function Course() {
  const { lang } = useApp()
  const nav = useNavigate()
  const lessons = COURSES[lang]
  const states = useLiveQuery(() => db.lessonStates.where('lang').equals(lang).toArray(), [lang], [] as LessonState[])
  const st = (l: CourseLesson) => states.find((s) => s.id === lessonStateId(l))
  const next = nextCourseFor(lang, states)
  const doneN = lessons.filter((l) => st(l)?.status === 'done').length
  const levels = [...new Set(lessons.map((l) => l.level))]

  return (
    <>
      <Header title="Курс" sub={`${LANG_META[lang].name} · ${lessons.length} уроков`} right={<LangSwitch />} />
      <Page className="space-y-4">
        {next && (
          <Card className="space-y-2" onClick={() => nav(`/course/${next.id}`)}>
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">{st(next) ? 'Продолжить' : 'Следующий урок'}</p>
            <p className="text-lg font-semibold">Урок {next.n}. {next.title}</p>
            <p className="text-sm text-mute" dir={LANG_META[lang].dir === 'rtl' ? 'rtl' : undefined}>{next.titleT}</p>
            <Btn className="w-full">{st(next) ? 'Продолжить урок' : 'Начать урок'}</Btn>
          </Card>
        )}
        {levels.map((lvl) => {
          const list = lessons.filter((l) => l.level === lvl)
          return (
            <section key={lvl} className="space-y-2">
              <div className="flex items-end gap-2">
                <h2 className="flex-1 text-lg font-semibold">Уровень {cefrLabel(lvl)}</h2>
                <span className="text-xs text-mute">пройдено {list.filter((l) => st(l)?.status === 'done').length} из {list.length}</span>
              </div>
              {COURSE_BOOKS[lang][lvl] && <p className="-mt-1 text-xs text-mute">по схеме учебника {COURSE_BOOKS[lang][lvl]}</p>}
              <Bar value={list.filter((l) => st(l)?.status === 'done').length / list.length} color={LANG_META[lang].color} />
              <Card className="!p-0">
                {list.map((l, i) => {
                  const s = courseStatus(l, st(l))
                  const reviewAfter = (i + 1) % REVIEW_EVERY === 0
                  const from = i + 2 - REVIEW_EVERY
                  return (
                    <div key={l.id}>
                      <button onClick={() => nav(`/course/${l.id}`)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${s.done ? 'bg-good text-white' : s.started ? 'bg-accent-soft text-accent' : 'bg-line text-mute'}`}>{s.done ? '✓' : l.n}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{l.title}</span>
                          <span className="block truncate text-xs text-mute" dir={LANG_META[lang].dir === 'rtl' ? 'rtl' : undefined}>{l.titleT}</span>
                          {s.started && !s.done && <Bar className="mt-1.5" value={s.part} />}
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          {next?.id === l.id && <Pill tone="accent">дальше</Pill>}
                          {s.best !== undefined && <Pill tone={s.best >= PASS ? 'good' : 'warn'}>{Math.round(s.best * 100)}%</Pill>}
                          {s.started && !s.done && s.best === undefined && s.part >= 0.75 && <Pill tone="warn">осталась проверка</Pill>}
                          {s.started && !s.done && s.best !== undefined && s.best < PASS && <Pill tone="warn">пересдать</Pill>}
                        </span>
                      </button>
                      {reviewAfter && (
                        <button onClick={() => nav(`/course-review/${lang}/${lvl}/${from}-${i + 1}`)} className="flex w-full items-center gap-3 border-b border-line/70 bg-line/25 px-4 py-2.5 text-left last:border-0">
                          {(() => {
                            const rs = states.find((x) => x.id === `${lang}|${reviewId(lvl, from, i + 1)}`)
                            const best = rs?.answers['__best']?.ok
                            const doneR = rs?.status === 'done' || best !== undefined
                            const total = rs ? (JSON.parse(rs.answers['__order']?.given ?? '[]') as string[]).length : 0
                            const inProg = !!rs && total > 0 && rs.step < total
                            return (
                              <>
                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm ${doneR ? 'bg-good text-white' : inProg ? 'bg-accent-soft text-accent' : 'bg-card'}`}>{doneR ? '✓' : '↻'}</span>
                                <span className="flex-1 text-sm">Повторение: уроки {from}–{i + 1}{doneR && <span className="block text-xs text-mute">пройдено</span>}</span>
                                {inProg && <Pill tone="accent">{rs!.step} из {total}</Pill>}
                                {best !== undefined && <Pill tone={best >= 0.8 ? 'good' : 'warn'}>{Math.round(best * 100)}%</Pill>}
                              </>
                            )
                          })()}
                          <span className="text-accent">›</span>
                        </button>
                      )}
                    </div>
                  )
                })}
              </Card>
            </section>
          )
        })}
        {doneN === lessons.length && lessons.length > 0 && <Note tone="good">Все уроки этого уровня пройдены. Следующий уровень курса появится здесь.</Note>}
        <Card className="space-y-2">
          <p className="font-medium">Справочник по темам</p>
          <p className="text-sm text-mute">Вся грамматика и лексика Pre-A1 → C2 по темам: правила, шпаргалки, экзамены. Уроки курса засчитывают пройденные темы автоматически.</p>
          <Btn variant="ghost" className="w-full" onClick={() => nav('/program')}>Открыть темы программы</Btn>
        </Card>
      </Page>
    </>
  )
}

/** «Revise and Check» after every few lessons: mixed tasks from those lessons, no hints. Progress is saved after every answer. */
export function CourseReview() {
  const { lang = 'en', level, range = '1-3' } = useParams()
  const l = lang as Lang
  useSession(l, 'review')
  const nav = useNavigate()
  const [from, to] = range.split('-').map(Number)
  const lessons = COURSES[l].filter((x) => (!level || x.level === level) && x.n >= from && x.n <= to)
  const lvl = (level ?? lessons[0]?.level ?? 'A1') as Cefr
  const sid = `${l}|${reviewId(lvl, from, to)}`
  const pool = useMemo(() => lessons.flatMap((ls) => [...ls.grammar.flatMap((g) => g.ex), ...ls.check].filter((e) => e.t !== 'speak' && e.t !== 'write').map((ex) => ({ ex, lesson: ls }))), [range, lang, level]) // eslint-disable-line react-hooks/exhaustive-deps
  const saved = useLiveQuery(async () => (await db.lessonStates.get(sid)) ?? null, [sid])
  const [run, setRun] = useState<{ order: string[]; scores: number[] } | null>(null)

  // restore an unfinished review, or start a new random set
  useEffect(() => {
    if (saved === undefined || run) return
    const order: string[] = saved?.answers['__order'] ? JSON.parse(saved.answers['__order'].given) : []
    const scores: number[] = saved?.answers['__scores'] ? JSON.parse(saved.answers['__scores'].given) : []
    if (saved && order.length && scores.length < order.length) setRun({ order, scores })
    else if (!saved) fresh()
  }, [saved]) // eslint-disable-line react-hooks/exhaustive-deps

  function fresh() {
    const order = pool.map((x) => [Math.random(), x.ex.id] as const).sort((a, b) => a[0] - b[0]).slice(0, 15).map((x) => x[1])
    setRun({ order, scores: [] })
  }
  async function save(order: string[], scores: number[], done: boolean) {
    const t0 = Date.now()
    const avg = scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length)
    await db.lessonStates.put({
      id: sid, lang: l, lessonId: reviewId(lvl, from, to), version: COURSE_VERSION, step: scores.length, startedAt: saved?.startedAt ?? t0, updatedAt: t0,
      // a passed review stays «пройдено» while it is being retaken
      status: done || saved?.answers['__best'] ? 'done' : 'in_progress',
      answers: { __order: { ok: 0, given: JSON.stringify(order) }, __scores: { ok: 0, given: JSON.stringify(scores) }, ...(done ? { __best: { ok: Math.max(avg, saved?.answers['__best']?.ok ?? 0), given: '' }, __last: { ok: avg, given: '' } } : saved?.answers['__best'] ? { __best: saved.answers['__best'] } : {}) },
    })
  }

  const head = <Header title={`Повторение: уроки ${from}–${to}`} sub={cefrLabel(lvl)} back="/course" />
  if (!lessons.length) return <>{head}<Page><Note>Нет уроков для повторения.</Note></Page></>

  // finished earlier and not restarted: show the result
  if (!run && saved?.status === 'done') {
    const best = saved.answers['__best']?.ok ?? 0
    const last = saved.answers['__last']?.ok ?? best
    return (
      <>{head}<Page className="space-y-4"><Card className="space-y-3">
        <Pill tone="good">пройдено</Pill>
        <p className="text-3xl font-semibold">{Math.round(last * 100)}%</p>
        {best > last && <p className="text-sm text-mute">Лучший результат: {Math.round(best * 100)}%</p>}
        <div className="flex gap-2"><Btn variant="ghost" onClick={fresh}>Пройти ещё раз</Btn><Btn className="flex-1" onClick={() => nav('/course')}>К урокам</Btn></div>
      </Card></Page></>
    )
  }
  if (!run) return <>{head}<Page><p className="text-sm text-mute">Загружаю…</p></Page></>

  const items = run.order.map((id) => pool.find((x) => x.ex.id === id)).filter((x) => !!x).map((x) => x!)
  const i = run.scores.length
  const done = i >= items.length
  const score = run.scores.reduce((a, b) => a + b, 0) / Math.max(1, run.scores.length)
  return (
    <>
      {head}
      <Page className="space-y-4">
        {!done ? (
          <Card className="space-y-3">
            <div className="flex items-center gap-2"><p className="flex-1 text-sm text-mute">Урок {items[i].lesson.n}: {items[i].lesson.title}</p><span className="text-xs text-mute">{i + 1} из {items.length}</span></div>
            <Bar value={i / items.length} />
            {i > 0 && <p className="text-xs text-mute">Прогресс сохраняется — можно выйти и продолжить позже.</p>}
            <Exercise key={items[i].ex.id + i} ex={items[i].ex} lang={l} topicId={items[i].lesson.covers[0]} examMode onDone={async (r) => {
              await recordAttempt({ lang: l, topicId: items[i].lesson.covers[0], lessonId: items[i].lesson.id, exType: items[i].ex.t, skill: items[i].ex.skill, stage: 4, score: r.score, hint: r.hint, ms: r.ms, at: Date.now(), verified: r.verified })
              const sc = [...run.scores, r.score]
              const finished = sc.length >= items.length
              await save(run.order, sc, finished)
              setRun({ order: run.order, scores: sc })
              if (finished) {
                const avg = sc.reduce((a, b) => a + b, 0) / sc.length
                if (avg >= 0.8) for (const ls of lessons) for (const t of ls.covers) await recordRetention(l, t, avg)
              }
            }} />
          </Card>
        ) : (
          <Card className="space-y-3">
            <Pill tone="good">пройдено</Pill>
            <p className="text-3xl font-semibold">{Math.round(score * 100)}%</p>
            <Note tone={score >= 0.8 ? 'good' : 'warn'}>{score >= 0.8 ? 'Материал этих уроков держится крепко.' : 'Есть что подтянуть. Ошибки сохранены в «Мои ошибки» — их можно потренировать отдельно, а сложные разделы уроков пройти ещё раз.'}</Note>
            <div className="flex gap-2"><Btn variant="ghost" onClick={() => nav('/mistakes')}>Мои ошибки</Btn><Btn className="flex-1" onClick={() => nav('/course')}>К урокам</Btn></div>
          </Card>
        )}
      </Page>
    </>
  )
}
