import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../core/db'
import type { Lang, Lesson } from '../core/types'
import { cefrLabel } from '../core/types'
import { topicById, CURRICULA } from '../content'
import { aiAvailable } from '../ai/client'
import { LESSON_PARTS, lessonPart, seriesExamLesson, type Duration } from '../learning/lessons'
import { isMastered, tpId } from '../learning/progress'
import { useSession } from '../core/app'
import { Btn, Card, Header, Note, Page, Pill, Seg, Spinner } from '../ui/kit'
import { Md } from '../ui/Md'
import { ExamRunner, type ExamMode } from '../ui/ExamRunner'
import { STAGE_LABEL } from './Program'
import { FavButton, exportMd } from './Cheatsheets'

export default function TopicPage() {
  const { id = '' } = useParams()
  const topic = topicById(id)
  const lang = id.split('.')[0] as Lang
  const nav = useNavigate()
  const [lessons, setLessons] = useState<(Lesson | undefined)[]>([])
  const [loading, setLoading] = useState(true)
  const [gen, setGen] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [ai, setAi] = useState(false)
  const [exam, setExam] = useState<ExamMode | null>(null)
  const [dur, setDur] = useState<Duration>(30)
  const progress = useLiveQuery(() => db.topicProgress.get(tpId(lang, id)), [id])
  const states = useLiveQuery(() => db.lessonStates.where('lang').equals(lang).filter((s) => s.lessonId.startsWith(id)).toArray(), [id], [])
  const lesson = lessons[0]

  const make = async (part: number) => {
    setGen(part); setErr('')
    try {
      const l = await lessonPart(id, part, true)
      setLessons((prev) => { const n = [...prev]; n[part - 1] = l; return n })
    } catch (e) { setErr((e as Error).message) }
    setGen(null)
  }

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.all([Promise.all(LESSON_PARTS.map((p) => lessonPart(id, p.n, false))), aiAvailable()]).then(([ls, a]) => {
      if (!alive) return
      setLessons(ls); setAi(a); setLoading(false)
      // every topic has its lessons: lesson 1 is prepared as soon as the topic is opened
      if (!ls[0] && a && topicById(id)) make(1)
    })
    return () => { alive = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!topic) return <><Header title="Тема не найдена" back /><Page><Note>Такой темы нет в программе.</Note></Page></>

  const prereq = topic.prereq.map((p) => CURRICULA[lang].topics.find((t) => t.id === p)).filter(Boolean)
  const retentionDue = progress?.retentionDue && progress.retentionDue <= Date.now() && !progress.retentionPassed

  return (
    <>
      <Header title={topic.title} sub={CURRICULA[lang].modules.find((m) => m.id === topic.module)?.title ?? cefrLabel(topic.level)} back />
      <Page className="space-y-4">
        {exam && lesson ? (
          <ExamSession lang={lang} lesson={seriesExamLesson(lesson, lessons[1])} mode={exam} onFinish={() => setExam(null)} />
        ) : (
          <>
            <Card className="space-y-2">
              <p>{topic.summary}</p>
              <p className="text-sm"><span className="text-mute">Результат: </span>{topic.cando}</p>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone={isMastered(progress) ? 'good' : 'mute'}>{isMastered(progress) ? 'освоена' : `стадия: ${STAGE_LABEL[progress?.stage ?? 0]}`}</Pill>
                {progress?.examBest != null && <Pill>экзамен: {Math.round(progress.examBest * 100)}%</Pill>}
                {progress?.retentionPassed && <Pill tone="good">удержание подтверждено</Pill>}
                {lessons.some((l) => l?.source === 'ai') && <Pill tone="warn">уроки составлены AI по программе</Pill>}
              </div>
              <Ladder stage={progress?.stage ?? 0} />
              {!!prereq.length && <p className="text-xs text-mute">Опирается на: {prereq.map((p) => p!.title).join(', ')}</p>}
            </Card>

            {retentionDue && lesson && <Note tone="warn">Пора отсроченной проверки: без подсказок, в новых формулировках. <button className="underline" onClick={() => setExam('retention')}>Пройти (≈5 мин)</button></Note>}

            {loading ? <Spinner /> : (
              <Card className="space-y-3">
                <div className="flex items-end gap-2"><p className="flex-1 font-medium">Уроки темы</p><span className="text-xs text-mute">{lessons.filter(Boolean).length} из {LESSON_PARTS.length} готово</span></div>
                <div><p className="mb-1 text-xs text-mute">Длительность урока</p>
                  <Seg value={String(dur) as '30'} onChange={(v) => setDur(Number(v) as Duration)} options={[{ v: '5', l: '5 мин' }, { v: '15', l: '15' }, { v: '30', l: '30' }, { v: '60', l: '60' }, { v: '120', l: '120' }] as { v: '30'; l: string }[]} />
                </div>
                {LESSON_PARTS.map((part, i) => {
                  const l = lessons[i]
                  const st = l ? states.find((s) => s.lessonId === l.id) : undefined
                  const locked = i > 0 && !lessons[0]
                  return (
                    <div key={part.n} className="rounded-xl border border-line p-3">
                      <div className="flex items-start gap-3">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${st?.status === 'done' ? 'bg-good text-white' : 'bg-accent-soft text-accent'}`}>{st?.status === 'done' ? '✓' : part.n}</span>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">Урок {part.n}. {part.title}</p>
                          <p className="text-xs text-mute">{l ? l.goal : part.what}</p>
                        </div>
                      </div>
                      <div className="mt-2">
                        {l ? (
                          <Btn className="w-full" variant={st?.status === 'done' ? 'ghost' : 'primary'} onClick={() => nav(`/lesson/${encodeURIComponent(l.id)}?d=${dur}`)}>{st?.status === 'in_progress' ? 'Продолжить с того же места' : st?.status === 'done' ? 'Пройти ещё раз' : 'Начать урок'}</Btn>
                        ) : gen === part.n ? (
                          <Btn className="w-full" disabled>Готовлю урок… (до минуты)</Btn>
                        ) : ai ? (
                          <Btn className="w-full" variant="soft" disabled={locked || gen !== null} onClick={() => make(part.n)}>{locked ? 'Сначала будет готов урок 1' : 'Подготовить урок'}</Btn>
                        ) : <p className="text-xs text-mute">Нужен AI: Настройки → AI и голос.</p>}
                      </div>
                    </div>
                  )
                })}
                {err && <Note tone="bad">{err}</Note>}
                {lesson && (
                  <div className="grid grid-cols-2 gap-2">
                    <Btn variant="ghost" onClick={() => setExam('exam')}>Экзамен по теме (10)</Btn>
                    <Btn variant="ghost" onClick={() => setExam('skip')}>Уже знаю — тест</Btn>
                  </div>
                )}
              </Card>
            )}

            {lessons.map((l, i) => l && (
              <Card key={l.id}>
                <div className="mb-2 flex items-center gap-2"><p className="flex-1 font-medium">Шпаргалка{lessons.filter(Boolean).length > 1 ? ` · урок ${i + 1}` : ''}</p><FavButton lang={lang} refId={l.id} /><Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={() => exportMd(l.cheatsheet, `${topic.title}${i ? ` (урок ${i + 1})` : ''}.md`)}>.md</Btn></div>
                <Md text={l.cheatsheet} />
              </Card>
            ))}
          </>
        )}
      </Page>
    </>
  )
}

function ExamSession({ lang, lesson, mode, onFinish }: { lang: Lang; lesson: Lesson; mode: ExamMode; onFinish: () => void }) {
  useSession(lang, 'exam')
  return <ExamRunner lesson={lesson} lang={lang} mode={mode} onFinish={onFinish} />
}

export function Ladder({ stage }: { stage: number }) {
  return (
    <div className="flex gap-1 pt-1">
      {[1, 2, 3, 4, 5].map((s) => (
        <div key={s} className="flex-1">
          <div className={`h-1.5 rounded-full ${s <= stage ? 'bg-accent' : 'bg-line'}`} />
          <p className={`mt-1 text-[10px] ${s <= stage ? 'text-ink' : 'text-mute'}`}>{STAGE_LABEL[s]}</p>
        </div>
      ))}
    </div>
  )
}
