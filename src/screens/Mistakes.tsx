import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp, useSession } from '../core/app'
import { db, type ErrorRow } from '../core/db'
import type { ErrorType, Exercise as Ex, Lang } from '../core/types'
import { ERROR_LABEL } from '../core/types'
import { topicById } from '../content'
import { aiAvailable } from '../ai/client'
import { moreExercises } from '../ai/prompts'
import { errorMastered, markErrorFixed, recordAttempt } from '../learning/progress'
import { Bar, Btn, Card, Empty, Header, Note, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { Exercise } from '../ui/Exercise'

export default function Mistakes() {
  const { lang, setLang } = useApp()
  const [sp] = useSearchParams()
  useEffect(() => { const l = sp.get('lang') as Lang | null; if (l) setLang(l) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const errors = useLiveQuery(() => db.errors.where('lang').equals(lang).filter((e) => !e.deleted).toArray(), [lang], [])
  const [type, setType] = useState<ErrorType | ''>('')
  const [train, setTrain] = useState<Ex[] | null>(null)
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { aiAvailable().then(setAi) }, [])
  useEffect(() => { if (sp.get('train') && errors.length && !train) startWeak() }, [errors.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = errors.filter((e) => !errorMastered(e))
  const byType = Object.entries(open.reduce((a, e) => ({ ...a, [e.type]: (a[e.type as ErrorType] ?? 0) + e.count }), {} as Record<ErrorType, number>)).sort((a, b) => b[1] - a[1])
  const topicCounts = Object.entries(open.reduce((a, e) => (e.topicId ? { ...a, [e.topicId]: (a[e.topicId] ?? 0) + e.count } : a), {} as Record<string, number>)).sort((a, b) => b[1] - a[1])
  const list = (type ? errors.filter((e) => e.type === type) : errors).sort((a, b) => Number(errorMastered(a)) - Number(errorMastered(b)) || b.count - a.count)

  function startWeak() {
    const pick = [...open].sort((a, b) => b.count - a.count || a.fixedStreak - b.fixedStreak).slice(0, 12)
    setTrain(pick.map((e) => ({ id: e.id, t: 'gap', q: e.prompt, a: [e.correct], why: e.explanation, err: e.type })))
  }
  const miniLesson = async () => {
    const top = topicCounts[0]?.[0]
    const topic = top ? topicById(top) : undefined
    if (!topic) return
    setBusy(true); setErr('')
    try {
      const focus = open.filter((e) => e.topicId === top).slice(0, 6).map((e) => `«${e.given}» вместо «${e.correct}»`).join('; ')
      const r = await moreExercises(lang, topic, `мои ошибки: ${focus}`)
      setTrain(r.exercises)
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }

  if (train) return <Training lang={lang} items={train} onExit={() => setTrain(null)} />

  return (
    <>
      <Header title="Мои ошибки" sub={`${open.length} открытых · ${errors.length - open.length} исправлено`} back right={<LangSwitch />} />
      <Page className="space-y-4">
        {!errors.length ? <Empty title="Ошибок пока нет" text="Каждая ошибка в уроках, тестах, письме и разговоре сохраняется сюда автоматически." /> : (
          <>
            <Btn className="w-full" disabled={!open.length} onClick={startWeak}>Тренировать мои слабые места</Btn>
            {ai && !!topicCounts.length && <Btn variant="soft" className="w-full" disabled={busy} onClick={miniLesson}>{busy ? 'Готовлю…' : `Мини-урок по теме «${topicById(topicCounts[0][0])?.title}»`}</Btn>}
            {err && <Note tone="bad">{err}</Note>}
            <Card className="space-y-2">
              <p className="text-sm font-medium">Карта слабых мест</p>
              {byType.map(([t, n]) => <div key={t} className="flex items-center gap-2 text-sm"><span className="w-40 shrink-0">{ERROR_LABEL[t as ErrorType]}</span><Bar value={n / byType[0][1]} color="var(--color-warn)" className="flex-1" /><span className="w-8 text-right text-mute">{n}</span></div>)}
            </Card>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setType('')} className={`rounded-full border px-3 py-1 text-sm ${!type ? 'border-accent bg-accent-soft' : 'border-line'}`}>Все</button>
              {(Object.keys(ERROR_LABEL) as ErrorType[]).filter((t) => errors.some((e) => e.type === t)).map((t) => <button key={t} onClick={() => setType(t)} className={`rounded-full border px-3 py-1 text-sm ${type === t ? 'border-accent bg-accent-soft' : 'border-line'}`}>{ERROR_LABEL[t]}</button>)}
            </div>
            {list.map((e) => <ErrorCard key={e.id} e={e} />)}
          </>
        )}
      </Page>
    </>
  )
}

function ErrorCard({ e }: { e: ErrorRow }) {
  const done = errorMastered(e)
  return (
    <Card className={done ? 'opacity-60' : ''}>
      <div className="mb-1 flex flex-wrap gap-1.5"><Pill tone="warn">{ERROR_LABEL[e.type]}</Pill>{e.topicId && <Pill>{topicById(e.topicId)?.title}</Pill>}{done ? <Pill tone="good">исправлено</Pill> : <Pill>освоение {e.fixedStreak}/3</Pill>}</div>
      <p className="text-sm text-mute">{e.prompt}</p>
      <p className="mt-1"><del className="text-bad">{e.given}</del> → <b className="text-good">{e.correct}</b></p>
      {e.explanation && <p className="mt-1 text-sm">{e.explanation}</p>}
      <p className="mt-1 text-xs text-mute">повторялась {e.count}× · последний раз {new Date(e.lastAt).toLocaleDateString('ru-RU')}</p>
    </Card>
  )
}

function Training({ lang, items, onExit }: { lang: Lang; items: Ex[]; onExit: () => void }) {
  useSession(lang, 'weak')
  const [i, setI] = useState(0)
  const [ok, setOk] = useState(0)
  return (
    <>
      <Header title="Слабые места" sub={`${Math.min(i + 1, items.length)} из ${items.length}`} right={<button onClick={onExit} className="text-sm text-accent">Выйти</button>} />
      <Page>
        {i >= items.length ? (
          <Card className="space-y-3"><p className="text-2xl font-semibold">{ok} из {items.length}</p><p className="text-sm text-mute">Ошибка считается исправленной после 3 правильных ответов подряд.</p><Btn onClick={onExit}>Готово</Btn></Card>
        ) : (
          <Card><Exercise key={items[i].id + i} ex={items[i]} lang={lang} onDone={async (r) => {
            if (r.score >= 1) { setOk(ok + 1); await markErrorFixed(items[i].id) }
            await recordAttempt({ lang, exType: items[i].t, skill: 'grammar', score: r.score, hint: r.hint, ms: r.ms, at: Date.now(), verified: r.verified })
            setI(i + 1)
          }} /></Card>
        )}
      </Page>
    </>
  )
}
