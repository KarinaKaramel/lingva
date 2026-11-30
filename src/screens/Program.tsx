import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { db } from '../core/db'
import { cefrIndex, cefrLabel } from '../core/types'
import { CURRICULA, authoredLessonForTopic } from '../content'
import { gapTopics, isMastered, nextTopic } from '../learning/progress'
import { Bar, Btn, Card, Header, Note, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { t } from '../core/i18n'

export const STAGE_LABEL = ['не начата', 'узнавание', 'понимание', 'с подсказкой', 'самостоятельно', 'свободно']

export default function Program() {
  const { lang, profile } = useApp()
  const nav = useNavigate()
  const progress = useLiveQuery(() => db.topicProgress.where('lang').equals(lang).toArray(), [lang], [])
  const gaps = useLiveQuery(() => gapTopics(lang, profile?.overall), [lang, profile?.overall], [])
  const cur = CURRICULA[lang]
  const next = nextTopic(lang, progress, profile?.overall)
  const curIdx = profile?.overall ? cefrIndex(profile.overall) : 0

  return (
    <>
      <Header title={t('Учебная программа')} sub={`${cur.topics.length} тем · Pre-A1 → C2`} right={<LangSwitch />} />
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
        {cur.modules.map((m) => {
          const topics = cur.topics.filter((x) => x.module === m.id)
          const done = topics.filter((x) => isMastered(progress.find((p) => p.topicId === x.id))).length
          const below = cefrIndex(m.level) < curIdx
          return (
            <section key={m.id}>
              <div className="mb-2 flex items-end gap-2">
                <h2 className="flex-1 font-semibold">{m.title}</h2>
                <span className="text-xs text-mute">{done}/{topics.length}</span>
              </div>
              <Bar value={done / topics.length} className="mb-2" />
              {below && <p className="mb-2 text-xs text-mute">Ниже твоего уровня: темы можно не проходить заново — открой тему и сдай короткий контрольный тест.</p>}
              <Card className="!p-0">
                {topics.map((x) => {
                  const p = progress.find((pp) => pp.topicId === x.id)
                  const mastered = isMastered(p)
                  const prereqOk = x.prereq.every((id) => isMastered(progress.find((pp) => pp.topicId === id)) || below)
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
                        {authoredLessonForTopic(x.id) && <Pill tone="good">урок</Pill>}
                        {p?.retentionDue && p.retentionDue < Date.now() && !p.retentionPassed && <Pill tone="warn">проверка</Pill>}
                      </span>
                    </button>
                  )
                })}
              </Card>
            </section>
          )
        })}
      </Page>
    </>
  )
}
