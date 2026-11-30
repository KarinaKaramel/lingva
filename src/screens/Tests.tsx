import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp, useSession } from '../core/app'
import { db } from '../core/db'
import type { Lang, Lesson } from '../core/types'
import { cefrLabel, SKILL_LABEL, type Skill } from '../core/types'
import { topicById } from '../content'
import { lessonForTopic } from '../learning/lessons'
import { Btn, Card, Empty, Header, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { ExamRunner } from '../ui/ExamRunner'

export default function Tests() {
  const { lang, setLang } = useApp()
  const [sp] = useSearchParams()
  useEffect(() => { const l = sp.get('lang') as Lang | null; if (l) setLang(l) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const nav = useNavigate()
  const diags = useLiveQuery(() => db.diagnostics.where('lang').equals(lang).filter((d) => d.finished && !d.deleted).sortBy('at'), [lang], [])
  const progress = useLiveQuery(() => db.topicProgress.where('lang').equals(lang).toArray(), [lang], [])
  const [run, setRun] = useState<{ lesson: Lesson; mode: 'retention' } | null>(null)
  const due = progress.filter((p) => p.retentionDue && p.retentionDue <= Date.now() && !p.retentionPassed)
  // anti-illusion: re-test topics considered known/passed long ago, without hints and in a new order
  const illusion = progress.filter((p) => (p.examBest ?? 0) >= 0.8 && (!p.examAt || Date.now() - p.examAt > 14 * 86400_000)).slice(0, 5)

  const start = async (topicId: string) => { const l = await lessonForTopic(topicId, false); if (l) setRun({ lesson: l, mode: 'retention' }) }
  if (run) return <RetentionRun lang={lang} lesson={run.lesson} onExit={() => setRun(null)} />

  const skillKeys = [...new Set(diags.flatMap((d) => Object.keys(d.skills)))] as Skill[]
  return (
    <>
      <Header title="Тестирование" back right={<LangSwitch />} />
      <Page className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Card onClick={() => nav(`/diagnostic/${lang}`)}><p className="font-medium">Диагностика</p><p className="text-xs text-mute">быстрая или углублённая, адаптивная</p></Card>
          <Card onClick={() => nav('/program')}><p className="font-medium">Экзамены по темам</p><p className="text-xs text-mute">10 вопросов с ростом сложности</p></Card>
        </div>
        <section>
          <h2 className="mb-2 font-semibold">Проверка удержания</h2>
          {!due.length ? <p className="text-sm text-mute">Сейчас нет тем, которым пора отсроченная проверка.</p> : due.map((p) => (
            <Card key={p.id} onClick={() => start(p.topicId)} className="mb-2"><div className="flex items-center"><span className="flex-1">{topicById(p.topicId)?.title}</span><Pill tone="warn">пора</Pill></div></Card>
          ))}
        </section>
        <section>
          <h2 className="mb-1 font-semibold">Антииллюзия знаний</h2>
          <p className="mb-2 text-xs text-mute">Темы, сданные давно: проверка без подсказок и в другом порядке показывает разницу между «узнаю» и «умею».</p>
          {!illusion.length ? <p className="text-sm text-mute">Пока нечего проверять.</p> : illusion.map((p) => (
            <Card key={p.id} onClick={() => start(p.topicId)} className="mb-2"><div className="flex items-center"><span className="flex-1">{topicById(p.topicId)?.title}</span><span className="text-sm text-mute">лучший: {Math.round((p.examBest ?? 0) * 100)}%</span></div></Card>
          ))}
        </section>
        <section>
          <h2 className="mb-2 font-semibold">История диагностик</h2>
          {!diags.length ? <Empty title="Диагностик ещё не было" /> : (
            <Card className="overflow-x-auto !p-0">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-mute"><th className="p-2">Навык</th>{diags.map((d) => <th key={d.id} className="p-2">{new Date(d.at).toLocaleDateString('ru-RU')}</th>)}</tr></thead>
                <tbody>
                  <tr className="border-t border-line"><td className="p-2 font-medium">Общий</td>{diags.map((d) => <td key={d.id} className="p-2 font-medium">{d.overall ? cefrLabel(d.overall) : '—'}</td>)}</tr>
                  {skillKeys.map((k) => <tr key={k} className="border-t border-line"><td className="p-2">{SKILL_LABEL[k]}</td>{diags.map((d) => <td key={d.id} className="p-2">{d.skills[k] ? cefrLabel(d.skills[k]!.level) : '—'}</td>)}</tr>)}
                </tbody>
              </table>
            </Card>
          )}
        </section>
        <Btn variant="ghost" onClick={() => nav(`/diagnostic/${lang}`)}>Пройти диагностику снова</Btn>
      </Page>
    </>
  )
}

function RetentionRun({ lang, lesson, onExit }: { lang: Lang; lesson: Lesson; onExit: () => void }) {
  useSession(lang, 'exam')
  return (
    <>
      <Header title="Проверка удержания" sub={topicById(lesson.topicId)?.title} right={<button onClick={onExit} className="text-sm text-accent">Выйти</button>} />
      <Page><ExamRunner lesson={lesson} lang={lang} mode="retention" onFinish={onExit} /></Page>
    </>
  )
}
