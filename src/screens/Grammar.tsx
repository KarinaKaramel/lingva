import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { cefrLabel } from '../core/types'
import { CURRICULA, authoredLessonForTopic } from '../content'
import { cachedAiLesson } from '../learning/lessons'
import { Card, Header, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'

/** Grammar reference: any topic can be opened independently of the current lesson. */
export default function Grammar() {
  const { lang } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const topics = CURRICULA[lang].topics.filter((t) => t.kind === 'grammar' || t.kind === 'script' || t.kind === 'pronunciation')
  const aiReady = useLiveQuery(async () => (await Promise.all(topics.map(async (t) => [t.id, !!(await cachedAiLesson(t.id))] as const))).filter((x) => x[1]).map((x) => x[0]), [lang], [] as string[])
  const list = topics.filter((t) => !q || (t.title + t.summary).toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <Header title="Грамматический справочник" back right={<LangSwitch />} />
      <Page className="space-y-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск темы…" className="w-full rounded-xl border border-line bg-card px-3 py-2" />
        <Card className="!p-0">
          {list.map((t) => (
            <button key={t.id} onClick={() => nav(`/topic/${t.id}`)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left last:border-0">
              <span className="w-12 shrink-0 text-xs text-mute">{cefrLabel(t.level)}</span>
              <span className="min-w-0 flex-1"><span className="block">{t.title}</span><span className="block truncate text-xs text-mute">{t.summary}</span></span>
              {authoredLessonForTopic(t.id) ? <Pill tone="good">готово</Pill> : aiReady.includes(t.id) ? <Pill tone="warn">AI</Pill> : <Pill>по запросу</Pill>}
            </button>
          ))}
        </Card>
      </Page>
    </>
  )
}
