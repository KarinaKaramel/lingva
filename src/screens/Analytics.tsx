import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../core/app'
import { db, type Attempt } from '../core/db'
import type { Lang, Skill } from '../core/types'
import { CEFR, cefrLabel, ERROR_LABEL, SKILL_LABEL, type ErrorType } from '../core/types'
import { CURRICULA } from '../content'
import { LANG_META } from '../content/languages'
import { bestHour, dailyActivity, fatigueMinute, langStats, skillBreakdown } from '../learning/analytics'
import { isMastered } from '../learning/progress'
import { Bar, Card, Empty, Header, LangBadge, Page, pct, Seg } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'

const DAY = 86400_000

export default function Analytics() {
  const { lang, active } = useApp()
  const [tab, setTab] = useState<'lang' | 'all'>('lang')
  return (
    <>
      <Header title="Аналитика" back right={tab === 'lang' ? <LangSwitch /> : undefined} />
      <Page className="space-y-4">
        <Seg value={tab} onChange={setTab} options={[{ v: 'lang', l: LANG_META[lang].name }, { v: 'all', l: 'Сравнение языков' }]} />
        {tab === 'lang' ? <LangAnalytics lang={lang} /> : <AllLangs langs={active.map((p) => p.lang)} />}
      </Page>
    </>
  )
}

function LangAnalytics({ lang }: { lang: Lang }) {
  const nav = useNavigate()
  const s = useLiveQuery(() => langStats(lang), [lang])
  const profile = useLiveQuery(() => db.profiles.get(lang), [lang])
  const progress = useLiveQuery(() => db.topicProgress.where('lang').equals(lang).toArray(), [lang], [])
  const errors = useLiveQuery(() => db.errors.where('lang').equals(lang).filter((e) => !e.deleted && e.fixedStreak < 3).toArray(), [lang], [])
  const diags = useLiveQuery(() => db.diagnostics.where('lang').equals(lang).filter((d) => d.finished && !d.deleted).sortBy('at'), [lang], [])
  if (!s) return null
  if (!s.attempts.length && !s.sessions.length) return <Empty title="Данных пока нет" text="Аналитика строится только по реальным ответам и занятиям — после первых уроков здесь появится статистика." />
  const skills = skillBreakdown(s.attempts)
  const verified = countVerified(s.attempts)
  const weeks = weeklyAccuracy(s.attempts)
  const activity = dailyActivity(s.sessions)
  const fatigue = fatigueMinute(s.attempts, s.sessions)
  const hour = bestHour(s.attempts)
  const errByType = Object.entries(errors.reduce((a, e) => ({ ...a, [e.type]: (a[e.type as ErrorType] ?? 0) + e.count }), {} as Record<ErrorType, number>)).sort((a, b) => b[1] - a[1])
  const week = s.sessions.filter((x) => x.start > Date.now() - 7 * DAY)
  const month = s.sessions.filter((x) => x.start > Date.now() - 30 * DAY)
  const mins = (arr: typeof week) => Math.round(arr.reduce((a, x) => a + (x.end - x.start) / 60000, 0))

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Tile t="Оценка уровня" v={profile?.overall ? cefrLabel(profile.overall) : '—'} sub={profile?.overall ? 'диагностика + практика' : 'нет диагностики'} />
        <Tile t="Темы освоены" v={`${s.mastered} / ${s.totalTopics}`} sub={`изучается ${s.studied}`} />
        <Tile t="Активный словарь" v={s.activeWords} sub={`пассивный ${s.passiveWords} · всего ${s.words}`} />
        <Tile t="Точность (14 дн.)" v={pct(s.accuracy)} sub={`ошибок ${pct(s.errorRate)}`} />
        <Tile t="Удержание" v={pct(s.retention)} sub="успешные повторы за 30 дн." />
        <Tile t="На повторение" v={s.due} sub={`средняя память ${pct(s.avgR)}`} />
        <Tile t="Учебное время" v={`${Math.round(s.minutes / 60)} ч`} sub={`неделя ${mins(week)} мин · месяц ${mins(month)} мин`} />
        <Tile t="Разговорная практика" v={`${Math.round(s.speakingMin)} мин`} sub="тьютор и голос" />
        <Tile t="Открытые ошибки" v={s.openErrors} sub={`всего ${s.errors}`} />
      </div>

      <Card className="space-y-1 text-sm">
        <p className="font-medium">Качество данных</p>
        <p className="text-mute">Проверено автоматически: {verified.auto} · проверено AI: {verified.ai} · самооценка: {verified.self}. Самооценка учитывается, но помечается отдельно — это не настоящая проверка.</p>
      </Card>

      <Card className="space-y-2">
        <p className="font-medium">Прогресс по навыкам (60 дней)</p>
        {!skills.length && <p className="text-sm text-mute">Недостаточно ответов.</p>}
        {skills.sort((a, b) => b.n - a.n).map((k) => (
          <div key={k.skill} className="flex items-center gap-2 text-sm"><span className="w-44 shrink-0">{SKILL_LABEL[k.skill]}</span><Bar value={k.acc} className="flex-1" /><span className="w-20 text-right text-mute">{pct(k.acc)} · {k.n}</span></div>
        ))}
        {profile && Object.keys(profile.skills).length > 0 && <p className="pt-1 text-xs text-mute">Уровни по навыкам — в «Мои языки».</p>}
      </Card>

      <Card>
        <p className="mb-2 font-medium">Точность по неделям</p>
        <LineChart points={weeks} color={LANG_META[lang].color} />
      </Card>

      <Card>
        <p className="mb-2 font-medium">Календарь активности (12 недель)</p>
        <Heatmap days={activity} color={LANG_META[lang].color} />
      </Card>

      <Card>
        <p className="mb-2 font-medium">Карта знаний</p>
        {CEFR.map((lv) => {
          const topics = CURRICULA[lang].topics.filter((t) => t.level === lv)
          if (!topics.length) return null
          return (
            <div key={lv} className="mb-2 flex items-start gap-2">
              <span className="w-10 shrink-0 pt-0.5 text-xs text-mute">{cefrLabel(lv)}</span>
              <div className="flex flex-wrap gap-1">
                {topics.map((t) => {
                  const p = progress.find((x) => x.topicId === t.id)
                  const gap = errors.some((e) => e.topicId === t.id)
                  const bg = isMastered(p) ? 'var(--color-good)' : p?.stage ? `color-mix(in srgb, var(--color-accent) ${20 + p.stage * 15}%, transparent)` : 'var(--color-line)'
                  return <button key={t.id} title={t.title} onClick={() => nav(`/topic/${t.id}`)} className={`h-5 w-5 rounded ${gap ? 'ring-2 ring-warn' : ''}`} style={{ background: bg }} />
                })}
              </div>
            </div>
          )
        })}
        <p className="text-xs text-mute">Зелёный — освоено, синий — в процессе (ярче = выше стадия), оранжевая рамка — есть открытые ошибки.</p>
      </Card>

      <Card className="space-y-1">
        <p className="mb-1 font-medium">Карта слабых мест</p>
        {!errByType.length ? <p className="text-sm text-mute">Открытых ошибок нет.</p> : errByType.map(([t, n]) => <div key={t} className="flex items-center gap-2 text-sm"><span className="w-40 shrink-0">{ERROR_LABEL[t as ErrorType]}</span><Bar value={n / errByType[0][1]} color="var(--color-warn)" className="flex-1" /><span className="w-8 text-right">{n}</span></div>)}
      </Card>

      {diags.length > 0 && (
        <Card>
          <p className="mb-1 font-medium">Динамика диагностик</p>
          {diags.map((d) => <p key={d.id} className="text-sm">{new Date(d.at).toLocaleDateString('ru-RU')} — {d.overall ? cefrLabel(d.overall) : '—'} <span className="text-mute">(уверенность {pct(d.confidence)})</span></p>)}
        </Card>
      )}

      <Card className="space-y-1 text-sm">
        <p className="font-medium">Отчёт</p>
        <p>За неделю: {mins(week)} мин, {week.length} занятий. За месяц: {mins(month)} мин.</p>
        {fatigue ? <p>Точность падает примерно после {fatigue} минут непрерывной работы — планировщик делает блоки короче.</p> : <p className="text-mute">Для анализа утомления нужно больше длинных занятий.</p>}
        {hour !== undefined && <p>Лучшая точность — около {hour}:00.</p>}
        {skills.length >= 2 && <p>Слабее всего: {SKILL_LABEL[[...skills].filter((x) => x.n >= 5).sort((a, b) => a.acc - b.acc)[0]?.skill as Skill] ?? '—'}.</p>}
      </Card>
    </>
  )
}

function AllLangs({ langs }: { langs: Lang[] }) {
  const rows = useLiveQuery(async () => Promise.all(langs.map(async (l) => ({ l, s: await langStats(l), p: await db.profiles.get(l) }))), [langs.join()], [])
  if (!rows.length) return null
  const maxMin = Math.max(1, ...rows.map((r) => r.s.sessions.filter((x) => x.start > Date.now() - 30 * DAY).reduce((a, x) => a + (x.end - x.start) / 60000, 0)))
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-mute"><th className="p-1.5" /><th className="p-1.5">Уровень</th><th className="p-1.5">Мин/30 дн.</th><th className="p-1.5">Точность</th><th className="p-1.5">Освоено</th><th className="p-1.5">Слов</th><th className="p-1.5">Повтор</th></tr></thead>
        <tbody>{rows.map(({ l, s, p }) => {
          const m = s.sessions.filter((x) => x.start > Date.now() - 30 * DAY).reduce((a, x) => a + (x.end - x.start) / 60000, 0)
          return (
            <tr key={l} className="border-t border-line">
              <td className="p-1.5"><LangBadge lang={l} /></td>
              <td className="p-1.5">{p?.overall ? cefrLabel(p.overall) : '—'}</td>
              <td className="p-1.5"><div className="flex items-center gap-1"><Bar value={m / maxMin} color={LANG_META[l].color} className="w-12" />{Math.round(m)}</div></td>
              <td className="p-1.5">{pct(s.accuracy)}</td>
              <td className="p-1.5">{s.mastered}/{s.totalTopics}</td>
              <td className="p-1.5">{s.words}</td>
              <td className="p-1.5">{s.due}</td>
            </tr>
          )
        })}</tbody>
      </table>
    </Card>
  )
}

const Tile = ({ t, v, sub }: { t: string; v: string | number; sub?: string }) => (
  <Card className="!p-3"><p className="text-xs text-mute">{t}</p><p className="text-xl font-semibold">{v}</p>{sub && <p className="text-[11px] text-mute">{sub}</p>}</Card>
)

function countVerified(a: Attempt[]) {
  return { auto: a.filter((x) => x.verified === 'auto').length, ai: a.filter((x) => x.verified === 'ai').length, self: a.filter((x) => x.verified === 'self').length }
}

function weeklyAccuracy(a: Attempt[]) {
  const out: { label: string; v: number | null }[] = []
  for (let w = 11; w >= 0; w--) {
    const end = Date.now() - w * 7 * DAY, start = end - 7 * DAY
    const r = a.filter((x) => x.at >= start && x.at < end)
    out.push({ label: new Date(start).toLocaleDateString('ru-RU', { day: 'numeric', month: 'numeric' }), v: r.length >= 3 ? r.reduce((s, x) => s + x.score, 0) / r.length : null })
  }
  return out
}

function LineChart({ points, color }: { points: { label: string; v: number | null }[]; color: string }) {
  const W = 320, H = 110, pad = 18
  const xs = (i: number) => pad + (i * (W - pad * 2)) / (points.length - 1)
  const ys = (v: number) => H - pad - v * (H - pad * 2)
  const pts = points.map((p, i) => (p.v == null ? null : [xs(i), ys(p.v)] as const)).filter(Boolean) as (readonly [number, number])[]
  if (pts.length < 2) return <p className="text-sm text-mute">Нужно хотя бы 2 недели с ответами.</p>
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Точность по неделям">
      {[0, 0.5, 1].map((g) => <g key={g}><line x1={pad} x2={W - pad} y1={ys(g)} y2={ys(g)} stroke="var(--color-line)" /><text x={0} y={ys(g) + 3} fontSize="8" fill="var(--color-mute)">{g * 100}</text></g>)}
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth="2" />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.5" fill={color} />)}
      <text x={pad} y={H - 2} fontSize="8" fill="var(--color-mute)">{points[0].label}</text>
      <text x={W - pad} y={H - 2} fontSize="8" textAnchor="end" fill="var(--color-mute)">{points[points.length - 1].label}</text>
    </svg>
  )
}

function Heatmap({ days, color }: { days: { date: Date; minutes: number }[]; color: string }) {
  const max = Math.max(15, ...days.map((d) => d.minutes))
  const cols: typeof days[] = []
  for (let i = 0; i < days.length; i += 7) cols.push(days.slice(i, i + 7))
  return (
    <div className="flex gap-1">
      {cols.map((c, i) => <div key={i} className="flex flex-col gap-1">{c.map((d) => <div key={d.date.getTime()} title={`${d.date.toLocaleDateString('ru-RU')}: ${d.minutes} мин`} className="h-3.5 w-3.5 rounded-sm" style={{ background: d.minutes ? color : 'var(--color-line)', opacity: d.minutes ? 0.25 + 0.75 * (d.minutes / max) : 1 }} />)}</div>)}
    </div>
  )
}
