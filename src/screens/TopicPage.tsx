import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../core/db'
import type { Lang, Lesson } from '../core/types'
import { cefrLabel } from '../core/types'
import { topicById, CURRICULA } from '../content'
import { aiAvailable } from '../ai/client'
import { lessonForTopic, type Duration } from '../learning/lessons'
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
  const [lesson, setLesson] = useState<Lesson | undefined>()
  const [loading, setLoading] = useState(true)
  const [gen, setGen] = useState(false)
  const [err, setErr] = useState('')
  const [ai, setAi] = useState(false)
  const [exam, setExam] = useState<ExamMode | null>(null)
  const [dur, setDur] = useState<Duration>(30)
  const progress = useLiveQuery(() => db.topicProgress.get(tpId(lang, id)), [id])
  const state = useLiveQuery(() => lesson ? db.lessonStates.get(`${lang}|${lesson.id}`) : undefined, [lesson?.id])

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.all([lessonForTopic(id, false), aiAvailable()]).then(([l, a]) => { if (alive) { setLesson(l); setAi(a); setLoading(false) } })
    return () => { alive = false }
  }, [id])

  if (!topic) return <><Header title="Тема не найдена" back /><Page><Note>Такой темы нет в программе.</Note></Page></>

  const generate = async () => {
    setGen(true); setErr('')
    try { setLesson(await lessonForTopic(id, true)) } catch (e) { setErr((e as Error).message) }
    setGen(false)
  }

  const prereq = topic.prereq.map((p) => CURRICULA[lang].topics.find((t) => t.id === p)).filter(Boolean)
  const retentionDue = progress?.retentionDue && progress.retentionDue <= Date.now() && !progress.retentionPassed

  return (
    <>
      <Header title={topic.title} sub={`${cefrLabel(topic.level)} · ${CURRICULA[lang].modules.find((m) => m.id === topic.module)?.title}`} back />
      <Page className="space-y-4">
        {exam && lesson ? (
          <ExamSession lang={lang} lesson={lesson} mode={exam} onFinish={() => setExam(null)} />
        ) : (
          <>
            <Card className="space-y-2">
              <p>{topic.summary}</p>
              <p className="text-sm"><span className="text-mute">Результат: </span>{topic.cando}</p>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone={isMastered(progress) ? 'good' : 'mute'}>{isMastered(progress) ? 'освоена' : `стадия: ${STAGE_LABEL[progress?.stage ?? 0]}`}</Pill>
                {progress?.examBest != null && <Pill>экзамен: {Math.round(progress.examBest * 100)}%</Pill>}
                {progress?.retentionPassed && <Pill tone="good">удержание подтверждено</Pill>}
                {lesson?.source === 'ai' && <Pill tone="warn">урок сгенерирован AI по программе</Pill>}
              </div>
              <Ladder stage={progress?.stage ?? 0} />
              {!!prereq.length && <p className="text-xs text-mute">Опирается на: {prereq.map((p) => p!.title).join(', ')}</p>}
            </Card>

            {retentionDue && lesson && <Note tone="warn">Пора отсроченной проверки: без подсказок, в новых формулировках. <button className="underline" onClick={() => setExam('retention')}>Пройти (≈5 мин)</button></Note>}

            {loading ? <Spinner /> : lesson ? (
              <Card className="space-y-3">
                <p className="font-medium">{lesson.title}</p>
                <p className="text-sm text-mute">{lesson.goal}</p>
                <div><p className="mb-1 text-xs text-mute">Длительность</p>
                  <Seg value={String(dur) as '30'} onChange={(v) => setDur(Number(v) as Duration)} options={[{ v: '5', l: '5 мин' }, { v: '15', l: '15' }, { v: '30', l: '30' }, { v: '60', l: '60' }, { v: '120', l: '120' }] as { v: '30'; l: string }[]} />
                </div>
                <Btn className="w-full" onClick={() => nav(`/lesson/${encodeURIComponent(lesson.id)}?d=${dur}`)}>{state?.status === 'in_progress' ? 'Продолжить с того же места' : 'Начать урок'}</Btn>
                <div className="grid grid-cols-2 gap-2">
                  <Btn variant="ghost" onClick={() => setExam('exam')}>Экзамен (10)</Btn>
                  <Btn variant="ghost" onClick={() => setExam('skip')}>Уже знаю — тест</Btn>
                </div>
              </Card>
            ) : (
              <Card className="space-y-2">
                <p className="font-medium">Урока для этой темы пока нет в базе</p>
                <p className="text-sm text-mute">Готовые уроки написаны вручную для ключевых тем. Для остальных AI составляет урок строго по этой теме программы с учётом предыдущих тем; результат сохраняется и больше не генерируется.</p>
                {ai ? <Btn disabled={gen} onClick={generate}>{gen ? 'Составляю урок… (до минуты)' : 'Составить урок с AI'}</Btn>
                  : <Note>AI не подключён. Подключи Worker в Настройках → AI и голос — инструкция в README.</Note>}
                {err && <Note tone="bad">{err}</Note>}
              </Card>
            )}

            {lesson && (
              <Card>
                <div className="mb-2 flex items-center gap-2"><p className="flex-1 font-medium">Шпаргалка</p><FavButton lang={lang} refId={lesson.id} /><Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={() => exportMd(lesson.cheatsheet, `${topic.title}.md`)}>.md</Btn></div>
                <Md text={lesson.cheatsheet} />
              </Card>
            )}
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
