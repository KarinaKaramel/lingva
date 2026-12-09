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
import { type LangSignal, type PlanBlock } from '../learning/planner'
import { nextCourseFor } from './Course'
import { COURSES } from '../content/course'
import { t } from '../core/i18n'
import { Bar, Btn, Card, LangBadge, Note, Page, Pill } from '../ui/kit'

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
  const [signals, setSignals] = useState<LangSignal[]>([])
  const lessonStates = useLiveQuery(() => db.lessonStates.toArray(), [], [])
  const stats = useLiveQuery(async () => Object.fromEntries(await Promise.all(active.map(async (p) => [p.lang, await langStats(p.lang)] as const))), [active.map((p) => p.lang + p.updatedAt).join()])
  const lastBackup = useLiveQuery(async () => Math.max((await getSetting('lastSync', 0)) as number, (await getSetting('lastExport', 0)) as number), [], 0)

  useEffect(() => {
    let alive = true
    Promise.all(active.map(gatherSignal)).then((sig) => { if (alive) setSignals(sig) })
    return () => { alive = false }
  }, [active.map((p) => p.lang + p.updatedAt).join(), stats])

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
      <p className="-mt-1 mb-2 text-xs text-mute">Следующие уроки курса — по порядку.</p>
      <Card className="!p-0">
        {active.map((p) => {
          const lessons = COURSES[p.lang]
          const states = lessonStates.filter((x) => x.lang === p.lang)
          const next = lessons.length ? nextCourseFor(p.lang, states) : undefined
          const started = next && states.some((x) => x.id === `${p.lang}|${next.id}`)
          const doneN = lessons.filter((l) => states.some((x) => x.id === `${p.lang}|${l.id}` && x.status === 'done')).length
          return (
            <button key={p.lang} onClick={() => { setLang(p.lang); nav(next ? `/course/${next.id}` : '/course') }} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left last:border-0">
              <LangBadge lang={p.lang} />
              <span className="min-w-0 flex-1">
                {next ? (
                  <>
                    <span className="block text-[15px]">Урок {next.n}. {next.title}</span>
                    <span className="block truncate text-xs text-mute">{LANG_META[p.lang].name} · {cefrLabel(next.level)} · {doneN} из {lessons.length} пройдено</span>
                  </>
                ) : (
                  <>
                    <span className="block text-[15px]">{lessons.length ? 'Все уроки курса пройдены' : 'Курс скоро появится'}</span>
                    <span className="block truncate text-xs text-mute">{LANG_META[p.lang].name}</span>
                  </>
                )}
              </span>
              {next && <span className="text-accent">{started ? 'Продолжить' : t('Начать')} ›</span>}
            </button>
          )
        })}
      </Card>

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
