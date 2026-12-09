import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { db, getSetting } from '../core/db'
import type { Lang } from '../core/types'
import { cefrLabel, SKILL_LABEL, type Skill } from '../core/types'
import { LANG_META } from '../content/languages'
import { CURRICULA } from '../content'
import { gatherSignal, langStats } from '../learning/analytics'
import { planDay, restingLanguages, type DayPlan, type LangSignal, type PlanBlock } from '../learning/planner'
import { nextTopic } from '../learning/progress'
import { nextCourseFor } from './Course'
import { COURSES } from '../content/course'
import { t } from '../core/i18n'
import { Bar, Btn, Card, LangBadge, Note, Page, Pill } from '../ui/kit'

const BLOCK_LABEL: Record<PlanBlock['kind'], string> = {
  review: 'Повторение', lesson: 'Урок', weak: 'Слабые места', speaking: 'Разговор', reading: 'Чтение/аудирование', retention: 'Проверка удержания', diagnostic: 'Диагностика',
}

export function blockLink(lang: Lang, b: PlanBlock, topicId?: string, courseLessonId?: string) {
  switch (b.kind) {
    case 'review': return `/review?lang=${lang}&start=1`
    case 'lesson': return courseLessonId ? `/course/${courseLessonId}` : topicId ? `/topic/${topicId}` : '/course'
    case 'weak': return `/mistakes?lang=${lang}&train=1`
    case 'speaking': return `/speaking?lang=${lang}`
    case 'reading': return `/reading?lang=${lang}`
    case 'retention': return `/tests?lang=${lang}`
    case 'diagnostic': return `/diagnostic/${lang}`
  }
}

export default function Home() {
  const { active, setLang } = useApp()
  const nav = useNavigate()
  const [plans, setPlans] = useState<DayPlan[] | null>(null)
  const [signals, setSignals] = useState<LangSignal[]>([])
  const [restDay, setRestDay] = useState(false)
  const progress = useLiveQuery(() => db.topicProgress.toArray(), [], [])
  const lessonStates = useLiveQuery(() => db.lessonStates.toArray(), [], [])
  const stats = useLiveQuery(async () => Object.fromEntries(await Promise.all(active.map(async (p) => [p.lang, await langStats(p.lang)] as const))), [active.map((p) => p.lang + p.updatedAt).join()])
  const lastBackup = useLiveQuery(async () => Math.max((await getSetting('lastSync', 0)) as number, (await getSetting('lastExport', 0)) as number), [], 0)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const sig = await Promise.all(active.map(gatherSignal))
      const minutes = (await getSetting('minutesPerDay', 45)) as number
      const maxLangs = (await getSetting('maxLangsPerDay', 0)) as number
      const days = (await getSetting('studyDays', [0, 1, 2, 3, 4, 5, 6])) as number[]
      const rest = !days.includes(new Date().getDay())
      if (alive) { setSignals(sig); setRestDay(rest); setPlans(rest ? [] : planDay(sig, { minutesPerDay: minutes, maxLangsPerDay: maxLangs || undefined })) }
    })()
    return () => { alive = false }
  }, [active.map((p) => p.lang + p.updatedAt).join(), stats])

  const resting = plans ? restingLanguages(signals, plans) : []
  const recs = recommendations(signals)
  const daysSinceBackup = lastBackup ? Math.floor((Date.now() - lastBackup) / 86400000) : null

  return (
    <Page className="safe-top">
      <div className="mb-4 flex items-end justify-between">
        <div><p className="font-serif text-2xl italic">lingva.</p><p className="text-sm text-mute">{new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        <Btn variant="ghost" className="!px-3 !py-1.5 text-sm" onClick={() => nav('/languages')}>{t('Мои языки')}</Btn>
      </div>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {active.map((p) => {
          const s = stats?.[p.lang]
          const total = CURRICULA[p.lang].topics.length
          const courseTotal = COURSES[p.lang].length
          const courseDone = COURSES[p.lang].filter((l) => lessonStates.some((x) => x.id === `${p.lang}|${l.id}` && x.status === 'done')).length
          return (
            <Card key={p.lang} className="min-w-[230px] snap-start" onClick={() => { setLang(p.lang); nav('/course') }}>
              <div className="flex items-center gap-2"><LangBadge lang={p.lang} /><span className="font-medium">{LANG_META[p.lang].name}</span></div>
              <p className="mt-2 text-2xl font-semibold">{p.overall ? cefrLabel(p.overall) : '—'}<span className="ml-1 text-sm font-normal text-mute">→ {cefrLabel(p.target)}</span></p>
              <p className="text-xs text-mute">{p.overall ? (p.levelSource === 'self' ? 'указан тобой' : 'по диагностике и практике') : 'уровень не определён'}</p>
              <Bar className="mt-3" value={courseTotal ? courseDone / courseTotal : s ? s.mastered / total : 0} color={LANG_META[p.lang].color} />
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {!!courseTotal && <Pill tone={courseDone ? 'good' : 'mute'}>уроков {courseDone}/{courseTotal}</Pill>}
                <Pill>тем {s?.mastered ?? 0}/{total}</Pill>
                {!!s?.reviewsDue && <Pill tone="warn">{s.reviewsDue} на повтор</Pill>}
                {!!s?.newToday && <Pill>{s.newToday} новых карт.</Pill>}
                {!!s?.words && <Pill>{s.words} слов</Pill>}
              </div>
            </Card>
          )
        })}
      </div>

      {daysSinceBackup !== null && daysSinceBackup > 14 && <div className="mt-3"><Note tone="warn">Резервная копия не делалась {daysSinceBackup === Infinity ? 'ни разу' : `${daysSinceBackup} дн.`} Браузер на iPhone может очистить данные — <button className="underline" onClick={() => nav('/settings')}>включи синхронизацию или сохрани копию</button>.</Note></div>}
      {lastBackup === 0 && <div className="mt-3"><Note tone="warn">Данные хранятся только на этом устройстве. <button className="underline" onClick={() => nav('/settings')}>Включи синхронизацию с Google Drive или сохрани копию</button></Note></div>}

      <h2 className="mb-2 mt-6 text-lg font-semibold">{t('План на сегодня')}</h2>
      {!plans && <p className="text-sm text-mute">Считаю…</p>}
      {restDay && <Note>Сегодня день отдыха по твоему расписанию. Если хочется — открой любой раздел, прогресс засчитается.</Note>}
      <div className="space-y-3">
        {plans?.map((p) => {
          const next = nextTopic(p.lang, progress.filter((x) => x.lang === p.lang), active.find((a) => a.lang === p.lang)?.overall)
          const nextLesson = COURSES[p.lang].length ? nextCourseFor(p.lang, lessonStates.filter((x) => x.lang === p.lang)) : undefined
          return (
            <Card key={p.lang}>
              <div className="mb-2 flex items-center gap-2"><LangBadge lang={p.lang} /><span className="flex-1 font-medium">{LANG_META[p.lang].name}</span><span className="text-sm text-mute">{p.minutes} мин</span></div>
              {!!p.reasons.length && <p className="mb-2 text-xs text-mute">Почему сегодня: {p.reasons.join(' · ')}</p>}
              <div className="divide-y divide-line/70">
                {p.blocks.map((b, i) => (
                  <button key={i} onClick={() => { setLang(p.lang); nav(blockLink(p.lang, b, next?.id, nextLesson?.id)) }} className="flex w-full items-center gap-3 py-2.5 text-left">
                    <span className="w-14 shrink-0 text-sm text-mute">{b.minutes} мин</span>
                    <span className="min-w-0 flex-1"><span className="block text-[15px]">{BLOCK_LABEL[b.kind]}</span><span className="block truncate text-xs text-mute">{b.why}</span></span>
                    <span className="text-accent">{t('Начать')} ›</span>
                  </button>
                ))}
              </div>
            </Card>
          )
        })}
        {!!resting.length && <p className="text-xs text-mute">Сегодня отдыхают: {resting.map((l) => LANG_META[l].name).join(', ')} — чередование снижает нагрузку и путаницу между языками; они вернутся в план в ближайшие дни.</p>}
      </div>

      {!!recs.length && (
        <>
          <h2 className="mb-2 mt-6 text-lg font-semibold">{t('Рекомендации')}</h2>
          <Card className="space-y-2 text-sm">{recs.map((r, i) => <p key={i}>• {r}</p>)}</Card>
        </>
      )}
    </Page>
  )
}

function recommendations(signals: LangSignal[]): string[] {
  const out: string[] = []
  for (const s of signals) {
    const n = LANG_META[s.lang].name
    if (!s.hasDiagnostic) out.push(`${n}: пройди быструю диагностику — без неё программа строится по самооценке.`)
    if (s.avgR < 0.85 && s.avgR < 1) out.push(`${n}: средняя вероятность вспомнить слова ${Math.round(s.avgR * 100)}% — начинаешь забывать, повтори сегодня.`)
    if (s.errorRate >= 0.3) out.push(`${n}: ${Math.round(s.errorRate * 100)}% ответов с ошибками за 2 недели — потренируй слабые места.`)
    if (s.weakestSkill) out.push(`${n}: в упражнениях за месяц слабее всего «${SKILL_LABEL[s.weakestSkill as Skill] ?? s.weakestSkill}».`)
    if (s.daysIdle >= 5) out.push(`${n}: ${s.daysIdle} дн. без занятий — короткая сессия повторения поможет не растерять материал.`)
    if (s.sessionFatigueMin) out.push(`${n}: точность падает примерно после ${s.sessionFatigueMin} мин — уроки разбиваются на блоки этой длины.`)
  }
  return out.slice(0, 6)
}
