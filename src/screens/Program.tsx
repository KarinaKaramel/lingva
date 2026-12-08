import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { db } from '../core/db'
import { CEFR, cefrIndex, cefrLabel, type Cefr, type Lang } from '../core/types'
import type { QueueState } from '../learning/lessonQueue'
import { CURRICULA } from '../content'
import { PARTS, readyLessons } from '../learning/lessons'
import { continueQueue, enqueue, getQueue, LESSON_COST_USD, LESSON_SECONDS, missingLessons, stopQueue } from '../learning/lessonQueue'
import { aiAvailable } from '../ai/client'
import { gapTopics, isMastered, nextTopic } from '../learning/progress'
import { Bar, Btn, Card, Header, Note, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { t } from '../core/i18n'

const LEVEL_NAME: Record<Cefr, string> = {
  PreA1: 'Самое начало',
  A1: 'Начальный',
  A2: 'Элементарный',
  B1: 'Средний',
  B2: 'Выше среднего',
  C1: 'Продвинутый',
  C2: 'Владение в совершенстве',
}

function plural(n: number, [one, few, many]: [string, string, string]) {
  const m10 = n % 10, m100 = n % 100
  return `${n} ${m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many}`
}
const BLOCKS: [string, string, string] = ['блок', 'блока', 'блоков']
const TOPICS: [string, string, string] = ['тема', 'темы', 'тем']

export const STAGE_LABEL = ['не начата', 'узнавание', 'понимание', 'с подсказкой', 'самостоятельно', 'свободно']

export default function Program() {
  const { lang, profile } = useApp()
  const nav = useNavigate()
  const progress = useLiveQuery(() => db.topicProgress.where('lang').equals(lang).toArray(), [lang], [])
  const gaps = useLiveQuery(() => gapTopics(lang, profile?.overall), [lang, profile?.overall], [])
  const cur = CURRICULA[lang]
  const next = nextTopic(lang, progress, profile?.overall)
  const curIdx = profile?.overall ? cefrIndex(profile.overall) : 0
  const focusLevel: Cefr = next?.level ?? profile?.overall ?? 'PreA1'
  const ready = useLiveQuery(() => readyLessons(lang), [lang], new Map<string, Set<number>>())
  const queue = useLiveQuery(() => getQueue(), [], undefined)
  const hasAi = useLiveQuery(() => aiAvailable(), [], false)
  const byId = new Map(cur.topics.map((x) => [x.id, x]))
  const [open, setOpen] = useState<Partial<Record<Cefr, boolean>>>({})

  return (
    <>
      <Header title={t('Учебная программа')} sub={`${plural(cur.topics.length, TOPICS)} · ${plural(cur.modules.length, BLOCKS)} · Pre-A1 → C2`} right={<LangSwitch />} />
      <Page className="space-y-5">
        <div className="flex gap-2">
          <Btn className="flex-1" disabled={!next} onClick={() => next && nav(`/topic/${next.id}`)}>{next ? `Продолжить: ${next.title}` : 'Все темы освоены'}</Btn>
        </div>
        <div className="flex gap-2 text-sm">
          <Btn variant="ghost" className="flex-1" onClick={() => nav('/intensive')}>Интенсив 20 ч</Btn>
          <Btn variant="ghost" className="flex-1" onClick={() => nav('/grammar')}>Справочник</Btn>
        </div>
        {!profile?.overall && <Note>Уровень ещё не определён — программа начинается с основ. <button className="underline" onClick={() => nav(`/diagnostic/${lang}`)}>Пройти диагностику</button>, чтобы пропустить известное.</Note>}
        {!!gaps.length && (
          <Card>
            <p className="font-medium">Пробелы в базе</p>
            <p className="mb-2 text-xs text-mute">Темы ниже твоего уровня, в которых повторяются ошибки, — добавлены в персональную программу.</p>
            {gaps.map((g) => <button key={g.id} onClick={() => nav(`/topic/${g.id}`)} className="block py-1 text-left text-accent">{cefrLabel(g.level)} · {g.title}</button>)}
          </Card>
        )}
        {CEFR.map((lvl) => {
          const lvlTopics = cur.topics.filter((x) => x.level === lvl)
          if (!lvlTopics.length) return null
          const lvlDone = lvlTopics.filter((x) => isMastered(progress.find((p) => p.topicId === x.id))).length
          const isOpen = open[lvl] ?? lvl === focusLevel
          const mods = cur.modules.filter((m) => m.level === lvl)
          return (
            <section key={lvl} className="space-y-3">
              <button onClick={() => setOpen({ ...open, [lvl]: !isOpen })} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left">
                <span className="flex h-9 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-sm font-semibold text-accent">{cefrLabel(lvl)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{LEVEL_NAME[lvl]}</span>
                  <span className="block text-xs text-mute">{plural(mods.length, BLOCKS)} · {plural(lvlTopics.length, TOPICS)} · освоено {lvlDone}</span>
                  <Bar value={lvlDone / lvlTopics.length} className="mt-1.5" />
                </span>
                <span className={`text-mute transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span>
              </button>
              {isOpen && <LevelLessons lang={lang} level={lvl} topics={lvlTopics.map((x) => x.id)} ready={ready} queue={queue} hasAi={!!hasAi} />}
              {isOpen && mods.map((m) => {
          const topics = cur.topics.filter((x) => x.module === m.id)
          const done = topics.filter((x) => isMastered(progress.find((p) => p.topicId === x.id))).length
          const below = cefrIndex(m.level) < curIdx
          return (
            <div key={m.id}>
              <div className="mb-2 flex items-end gap-2">
                <h2 className="flex-1 font-semibold">{m.title.replace(/^[^·]*·\s*/, '')}</h2>
                <span className="text-xs text-mute">{done}/{topics.length}</span>
              </div>
              <Bar value={done / topics.length} className="mb-2" />
              {below && <p className="mb-2 text-xs text-mute">Ниже твоего уровня: темы можно не проходить заново — открой тему и сдай короткий контрольный тест.</p>}
              <Card className="!p-0">
                {topics.map((x) => {
                  const p = progress.find((pp) => pp.topicId === x.id)
                  const mastered = isMastered(p)
                  // the default order inside a block is just a sequence; flag only missing foundations from other blocks
                  const prereqOk = x.prereq.every((id) => isMastered(progress.find((pp) => pp.topicId === id)) || below || byId.get(id)?.module === x.module)
                  return (
                    <button key={x.id} onClick={() => nav(`/topic/${x.id}`)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left last:border-0">
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${mastered ? 'bg-good text-white' : p?.stage ? 'bg-accent-soft text-accent' : 'bg-line text-mute'}`}>{mastered ? '✓' : p?.stage ?? '·'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block">{x.title}</span>
                        <span className="block truncate text-xs text-mute">{p?.known ? 'знаю (контрольный тест сдан)' : p?.stage ? `стадия: ${STAGE_LABEL[p.stage]}` : x.summary}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        {next?.id === x.id && <Pill tone="accent">дальше</Pill>}
                        {!prereqOk && !mastered && <Pill>нужна база</Pill>}
                        {!!ready.get(x.id)?.size && <Pill tone="good">{ready.get(x.id)!.size >= PARTS ? `${PARTS} урока` : 'урок 1'}</Pill>}
                        {p?.retentionDue && p.retentionDue < Date.now() && !p.retentionPassed && <Pill tone="warn">проверка</Pill>}
                        {!mastered && (p?.examBest ?? 0) >= 0.8 && !(p?.retentionDue && p.retentionDue < Date.now()) && <Pill tone="good">экзамен сдан</Pill>}
                      </span>
                    </button>
                  )
                })}
              </Card>
            </div>
          )
        })}
            </section>
          )
        })}
      </Page>
    </>
  )
}

function LevelLessons({ lang, level, topics, ready, queue, hasAi }: { lang: Lang; level: Cefr; topics: string[]; ready: Map<string, Set<number>>; queue?: QueueState; hasAi: boolean }) {
  const total = topics.length * PARTS
  const have = topics.reduce((n, id) => n + (ready.get(id)?.size ?? 0), 0)
  const left = total - have
  const mine = queue?.items.some((i) => topics.includes(i.topicId))
  const running = !!queue?.running && !!queue.items.length
  const minutes = Math.max(1, Math.round((left * LESSON_SECONDS) / 60))
  const cost = left * LESSON_COST_USD
  return (
    <Card className="space-y-2">
      <div className="flex items-end gap-2">
        <p className="flex-1 font-medium">Уроки уровня {cefrLabel(level)}</p>
        <span className="text-xs text-mute">готово {have} из {total}</span>
      </div>
      <Bar value={have / total} />
      <p className="text-xs text-mute">У каждой темы {PARTS} урока: «Знакомство с темой» и «Закрепление и применение», плюс экзамен по теме. Урок 1 готовится сам, когда открываешь тему.</p>
      {left > 0 && (running && mine ? (
        <div className="space-y-2">
          <p className="text-sm">Готовлю уроки: {queue!.done} из {queue!.total}{queue!.failed ? ` · не удалось: ${queue!.failed}` : ''}. Можно заниматься дальше — подготовка идёт, пока приложение открыто.</p>
          <Bar value={queue!.total ? queue!.done / queue!.total : 0} />
          <Btn variant="ghost" className="w-full" onClick={() => stopQueue()}>Остановить</Btn>
        </div>
      ) : hasAi ? (
        <>
          {mine && queue?.items.length ? (
            <Btn variant="soft" className="w-full" onClick={() => continueQueue()}>Продолжить подготовку ({queue.items.length} осталось)</Btn>
          ) : (
            <Btn variant="soft" className="w-full" onClick={async () => enqueue(await missingLessons(lang, level), `${lang} ${level}`)}>Подготовить все уроки уровня ({left})</Btn>
          )}
          <p className="text-xs text-mute">Примерно {minutes} мин и ≈ ${cost < 0.1 ? cost.toFixed(2) : cost.toFixed(1)} за Gemini. Каждый урок составляется один раз и сохраняется — офлайн тоже работает.</p>
        </>
      ) : <p className="text-xs text-mute">Чтобы подготовить уроки, подключи AI: Настройки → AI и голос.</p>)}
      {queue?.error && mine && <Note tone="warn">{queue.error}</Note>}
    </Card>
  )
}
