import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../core/app'
import { db, getSetting, setSetting } from '../core/db'
import { cefrIndex, cefrLabel } from '../core/types'
import { CURRICULA } from '../content'
import { isMastered } from '../learning/progress'
import { Btn, Card, Header, Note, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'

interface IntensiveState { startedAt: number; topics: string[]; preDiag?: string; postDiag?: string; parts: Record<string, boolean> }

const PARTS = [
  { k: 'lesson', l: 'Урок по теме (≈60 мин)', to: (t: string) => `/topic/${t}` },
  { k: 'practice', l: 'Применение: разговор или письмо (≈45 мин)', to: () => '/speaking' },
  { k: 'review', l: 'Повторение (15 мин, всегда в конце)', to: () => '/review?start=1' },
]

/** 20-hour sprint: 10 × 2h sessions on the highest-yield topics, with tests before and after. Not "a language in 20 hours". */
export default function Intensive() {
  const { lang, profile } = useApp()
  const nav = useNavigate()
  const key = `intensive:${lang}`
  const st = useLiveQuery(() => getSetting<IntensiveState | null>(key, null), [key])
  const progress = useLiveQuery(() => db.topicProgress.where('lang').equals(lang).toArray(), [lang], [])
  const diags = useLiveQuery(() => db.diagnostics.where('lang').equals(lang).filter((d) => d.finished && !d.deleted).toArray(), [lang], [])

  const start = async () => {
    const lvl = profile?.overall ? cefrIndex(profile.overall) : 0
    // Pareto: core grammar and communication topics at the current level and the next one
    const pool = CURRICULA[lang].topics.filter((t) => cefrIndex(t.level) >= lvl && cefrIndex(t.level) <= lvl + 1 && !isMastered(progress.find((p) => p.topicId === t.id)))
    const ranked = [...pool.filter((t) => t.kind === 'communication' || t.kind === 'grammar' || t.kind === 'script'), ...pool.filter((t) => t.kind === 'vocab')]
    const last = diags[diags.length - 1]
    await setSetting(key, { startedAt: Date.now(), topics: ranked.slice(0, 10).map((t) => t.id), preDiag: last?.id, parts: {} } satisfies IntensiveState)
  }
  const toggle = async (k: string) => st && setSetting(key, { ...st, parts: { ...st.parts, [k]: !st.parts[k] } })

  if (!st) return (
    <>
      <Header title="Интенсив 20 часов" back right={<LangSwitch />} />
      <Page className="space-y-3">
        <Card className="space-y-2">
          <p>10 занятий по 2 часа на самых полезных темах твоего уровня: частотная лексика, ключевые конструкции, реальные ситуации. Каждое занятие заканчивается 15 минутами повторения. Занятие можно делить на части.</p>
          <p className="text-sm text-mute">Принцип 20 часов (Джош Кауфман) — быстрое освоение конкретного навыка, а не язык целиком.</p>
          <Note>Перед стартом пройди диагностику — её результат станет точкой «до», а повторная диагностика после 10-го занятия — точкой «после».</Note>
          <div className="flex gap-2"><Btn variant="ghost" onClick={() => nav(`/diagnostic/${lang}`)}>Диагностика «до»</Btn><Btn onClick={start}>Начать интенсив</Btn></div>
        </Card>
      </Page>
    </>
  )

  const doneSessions = st.topics.filter((t) => PARTS.every((p) => st.parts[`${t}:${p.k}`])).length
  const pre = diags.find((d) => d.id === st.preDiag)
  const post = diags.filter((d) => d.at > st.startedAt).pop()
  return (
    <>
      <Header title="Интенсив 20 часов" sub={`${doneSessions} / ${st.topics.length} занятий`} back right={<LangSwitch />} />
      <Page className="space-y-3">
        <Card className="flex items-center gap-4 text-sm">
          <div><p className="text-xs text-mute">До</p><p className="text-xl font-semibold">{pre?.overall ? cefrLabel(pre.overall) : '—'}</p></div>
          <div><p className="text-xs text-mute">После</p><p className="text-xl font-semibold">{post?.overall ? cefrLabel(post.overall) : '—'}</p></div>
          <Btn variant="ghost" className="ml-auto" onClick={() => nav(`/diagnostic/${lang}`)}>{doneSessions >= st.topics.length ? 'Диагностика «после»' : 'Диагностика'}</Btn>
        </Card>
        {st.topics.map((t, i) => {
          const topic = CURRICULA[lang].topics.find((x) => x.id === t)
          const all = PARTS.every((p) => st.parts[`${t}:${p.k}`])
          return (
            <Card key={t}>
              <div className="mb-2 flex items-center gap-2"><span className="text-sm text-mute">Занятие {i + 1}</span><span className="flex-1 font-medium">{topic?.title}</span>{all && <Pill tone="good">готово</Pill>}</div>
              {PARTS.map((p) => (
                <div key={p.k} className="flex items-center gap-2 py-1 text-sm">
                  <input type="checkbox" checked={!!st.parts[`${t}:${p.k}`]} onChange={() => toggle(`${t}:${p.k}`)} aria-label="Часть выполнена" />
                  <button className="flex-1 text-left" onClick={() => nav(p.to(t))}>{p.l} <span className="text-accent">›</span></button>
                </div>
              ))}
            </Card>
          )
        })}
        <Btn variant="ghost" onClick={() => setSetting(key, null)}>Сбросить интенсив</Btn>
      </Page>
    </>
  )
}
