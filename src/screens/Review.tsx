import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp, useSession } from '../core/app'
import { db, getSetting, setSetting, type StoredCard, type Word } from '../core/db'
import type { Lang } from '../core/types'
import { LANG_META } from '../content/languages'
import { gradeText } from '../learning/grading'
import { recordAttempt } from '../learning/progress'
import { MODE_LABEL, Rating, ratingFrom, retrievability, reviewCard, todayQueue } from '../learning/srs'
import { speak } from '../voice/voice'
import { Btn, Card, Empty, Header, Note, Page } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { CharBar } from '../ui/Exercise'
import type { Lang as L } from '../core/types'

type SetKey = 'today' | 'new' | 'hard' | 'forgotten' | 'unstable' | 'active' | 'passive' | 'mastered'
const SETS: { k: SetKey; l: string; d: string }[] = [
  { k: 'today', l: 'На сегодня', d: 'просроченные + новые в пределах дневного лимита' },
  { k: 'new', l: 'Новые', d: 'ещё не повторялись' },
  { k: 'hard', l: 'Сложные', d: '2+ провала или высокая сложность' },
  { k: 'forgotten', l: 'Забытые', d: 'были выучены, но провалены' },
  { k: 'unstable', l: 'Нестабильные', d: 'стабильность памяти < 7 дней' },
  { k: 'active', l: 'Активный словарь', d: 'умею вспомнить и употребить' },
  { k: 'passive', l: 'Пассивный словарь', d: 'узнаю, но не воспроизвожу' },
  { k: 'mastered', l: 'Хорошо усвоенные', d: 'стабильность > 60 дней' },
]

export function inSet(c: StoredCard, k: SetKey, t = Date.now()) {
  const f = c.fsrs
  switch (k) {
    case 'today': return c.due <= t
    case 'new': return f.state === 0
    case 'hard': return f.lapses >= 2 || f.difficulty > 7
    case 'forgotten': return f.state === 3
    case 'unstable': return f.state === 2 && f.stability < 7
    case 'active': return f.state === 2 && (c.mode === 'recall' || c.mode === 'context')
    case 'passive': return f.state === 2 && (c.mode === 'recognize' || c.mode === 'listen')
    case 'mastered': return f.stability > 60
  }
}

export default function Review() {
  const { lang, setLang } = useApp()
  const [sp] = useSearchParams()
  useEffect(() => { const l = sp.get('lang') as Lang | null; if (l) setLang(l) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useLiveQuery(() => db.cards.where('lang').equals(lang).filter((c) => !c.deleted).toArray(), [lang], [])
  const [session, setSession] = useState<StoredCard[] | null>(null)
  const [sessionKind, setSessionKind] = useState<SetKey>('today')
  const doneDay = useLiveQuery(() => getSetting<string>(`cardsDone:${lang}`, ''), [lang], '')
  const doneToday = doneDay === new Date().toDateString()
  const todayN = useLiveQuery(() => todayQueue(lang, cards).then((q) => q.total), [lang, cards], 0)

  const start = async (k: SetKey) => {
    const t = Date.now()
    let pick = cards.filter((c) => inSet(c, k, t))
    if (k === 'today') {
      const q = await todayQueue(lang, cards)
      pick = [...q.reviews.slice(0, 120), ...q.newCards.slice(0, q.freshCount)]
    }
    setSessionKind(k)
    setSession(interleave(pick.slice(0, 150)))
  }
  useEffect(() => { if (sp.get('start') && cards.length && !session) start('today') }, [cards.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (session) return <ReviewSession lang={lang} queue={session} onExit={() => setSession(null)} onFinish={sessionKind === 'today' ? () => setSetting(`cardsDone:${lang}`, new Date().toDateString()) : undefined} />
  const t = Date.now()
  return (
    <>
      <Header title="Повторение" sub="FSRS · интервальные повторения" right={<LangSwitch />} />
      <Page className="space-y-3">
        {!cards.length && <Empty title="Карточек пока нет" text="Слова попадают сюда из уроков, текстов и словаря. Каждое слово тренируется отдельно: узнавание, воспроизведение, на слух и в контексте." />}
        {doneToday && <Note tone="good">Сегодняшнее повторение пройдено ✓{todayN ? ` Ещё ${todayN} карт. можно повторить сейчас — по желанию.` : ''}</Note>}
        {!!cards.length && <Btn className="w-full" variant={doneToday ? 'ghost' : undefined} disabled={!todayN} onClick={() => start('today')}>{doneToday ? 'Повторить ещё' : 'Повторить сегодняшнее'}</Btn>}
        <div className="grid grid-cols-2 gap-2">
          {SETS.map((s) => {
            const n = s.k === 'today' ? todayN : cards.filter((c) => inSet(c, s.k, t)).length
            return (
              <Card key={s.k} onClick={n ? () => start(s.k) : undefined} className={n ? '' : 'opacity-50'}>
                <p className="text-2xl font-semibold">{n}</p><p className="text-sm font-medium">{s.l}</p><p className="text-xs text-mute">{s.d}</p>
              </Card>
            )
          })}
        </div>
        <p className="text-xs text-mute">Узнать слово в вариантах ≠ уметь его использовать: у каждого слова отдельные карточки на узнавание, воспроизведение, слух и контекст.</p>
      </Page>
    </>
  )
}

/** Interleave so the same word does not appear twice in a row. */
function interleave(cards: StoredCard[]) {
  const shuffled = [...cards].sort(() => Math.random() - 0.5)
  const out: StoredCard[] = []
  while (shuffled.length) {
    const idx = shuffled.findIndex((c) => c.wordId !== out[out.length - 1]?.wordId)
    out.push(shuffled.splice(idx >= 0 ? idx : 0, 1)[0])
  }
  return out
}

function ReviewSession({ lang, queue, onExit, onFinish }: { lang: L; queue: StoredCard[]; onExit: () => void; onFinish?: () => void }) {
  useSession(lang, 'review')
  const words = useLiveQuery(() => db.words.where('lang').equals(lang).toArray(), [lang], [])
  const [i, setI] = useState(0)
  const [stats, setStats] = useState({ ok: 0, n: 0 })
  const finished = !!words.length && i >= queue.length
  useEffect(() => { if (finished) onFinish?.() }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!words.length) return null
  if (i >= queue.length) {
    return (
      <>
        <Header title="Повторение завершено" />
        <Page><Card className="space-y-3"><p className="text-3xl font-semibold">{stats.n ? Math.round((stats.ok / stats.n) * 100) : 0}%</p><p className="text-mute">{stats.n} карточек. Следующие повторения запланированы FSRS автоматически.</p><Btn onClick={onExit}>Готово</Btn></Card></Page>
      </>
    )
  }
  const c = queue[i]
  const w = words.find((x) => x.id === c.wordId)
  if (!w) { setI(i + 1); return null }
  return (
    <>
      <Header title={`${i + 1} / ${queue.length}`} sub={MODE_LABEL[c.mode]} right={<button onClick={onExit} className="text-sm text-accent">Выйти</button>} />
      <Page>
        <CardQuestion key={c.id} card={c} word={w} words={words} lang={lang} onDone={(score) => { setStats((s) => ({ ok: s.ok + (score >= 1 ? 1 : 0), n: s.n + 1 })); setI(i + 1) }} />
      </Page>
    </>
  )
}

function CardQuestion({ card, word, words, lang, onDone }: { card: StoredCard; word: Word; words: Word[]; lang: L; onDone: (score: number) => void }) {
  const t0 = useRef(Date.now())
  const sense = word.entry.senses.find((s) => s.id === card.senseId) ?? word.entry.senses[0]
  const rtl = LANG_META[lang].dir === 'rtl'
  const [given, setGiven] = useState('')
  const [hint, setHint] = useState(false)
  const [res, setRes] = useState<{ score: number; typed: boolean } | null>(null)
  const example = sense?.examples?.find((e) => e.t.toLowerCase().includes(word.lemma.toLowerCase()))
  const mode = card.mode === 'context' && !example ? 'recall' : card.mode
  const options = useMemo(() => {
    const others = words.filter((x) => x.id !== word.id && !x.deleted).flatMap((x) => x.entry.senses.slice(0, 1).map((s) => s.meaning)).filter((m) => m !== sense?.meaning)
    if (others.length < 3) return null
    return [sense!.meaning, ...others.sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5)
  }, [word.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === 'listen' || mode === 'spell') speak(word.lemma, lang).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async (score: number, typed: boolean, rating?: number) => {
    const ms = Date.now() - t0.current
    setRes({ score, typed })
    await reviewCard(card, (rating ?? ratingFrom(score, hint, ms, typed)) as never, ms, hint)
    await recordAttempt({ lang, exType: 'review', skill: mode === 'recognize' ? 'vocabPassive' : mode === 'listen' ? 'listening' : 'vocabActive', score, hint, ms, at: Date.now(), verified: rating ? 'self' : 'auto' })
  }

  const prompt = (() => {
    if (mode === 'recognize') return <p dir={rtl ? 'rtl' : undefined} className={`text-3xl font-semibold ${rtl ? 'ar' : ''}`}>{word.lemma} <button onClick={() => speak(word.lemma, lang)} className="align-middle text-base text-accent">▶︎</button></p>
    if (mode === 'listen' || mode === 'spell') return <Btn variant="soft" onClick={() => speak(word.lemma, lang)}>▶︎ Прослушать</Btn>
    if (mode === 'context') return <p dir={rtl ? 'rtl' : undefined} className="text-xl">{example!.t.replace(new RegExp(word.lemma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '_____')}<span className="mt-1 block text-sm text-mute" dir="ltr">{example!.tr}</span></p>
    return <p className="text-2xl font-medium">{sense?.meaning}{sense?.register && <span className="ml-2 text-sm text-mute">{sense.register}</span>}</p>
  })()

  const typedMode = mode === 'recall' || mode === 'context' || mode === 'spell'
  return (
    <Card className="space-y-4">
      <div className="min-h-24">{prompt}</div>
      {!res && typedMode && (
        <form onSubmit={(e) => { e.preventDefault(); if (given.trim()) finish(gradeText(given, [word.lemma], lang).score, true) }} className="space-y-2">
          <input autoFocus autoCapitalize="off" autoCorrect="off" spellCheck={false} value={given} onChange={(e) => setGiven(e.target.value)} dir={rtl ? 'rtl' : undefined} placeholder="Напиши слово" className={`w-full rounded-xl border border-line bg-card px-3 py-3 ${rtl ? 'ar' : ''}`} />
          <CharBar lang={lang} onChar={(c) => setGiven(given + c)} />
          <div className="flex gap-2"><Btn type="submit" disabled={!given.trim()}>Проверить</Btn><Btn type="button" variant="ghost" onClick={() => setHint(true)}>Подсказка</Btn><Btn type="button" variant="ghost" onClick={() => finish(0, true)}>Не помню</Btn></div>
          {hint && <p className="text-sm text-mute">Начинается на «{word.lemma.slice(0, Math.max(1, Math.ceil(word.lemma.length / 4)))}…», {word.lemma.length} букв</p>}
        </form>
      )}
      {!res && !typedMode && (options ? (
        <div className="grid gap-2">{options.map((o) => <button key={o} onClick={() => finish(o === sense!.meaning ? 1 : 0, false)} className="rounded-xl border border-line bg-card px-4 py-3 text-left">{o}</button>)}</div>
      ) : <SelfRate onRate={(r) => finish(r >= Rating.Good ? 1 : r === Rating.Hard ? 0.7 : 0, false, r)} reveal={<p className="text-lg">{sense?.meaning}</p>} />)}
      {res && (
        <div className="space-y-3">
          <Note tone={res.score >= 1 ? 'good' : res.score > 0 ? 'warn' : 'bad'}>
            <p dir={rtl ? 'rtl' : undefined} className="text-lg font-medium">{word.lemma}</p>
            <p>{sense?.meaning}</p>
            {sense?.examples?.[0] && <p className="mt-1 text-sm"><span dir={rtl ? 'rtl' : undefined}>{sense.examples[0].t}</span> <span className="text-mute">— {sense.examples[0].tr}</span></p>}
            {res.typed && res.score < 1 && given && <p className="mt-1 text-sm">Твой ответ: {given}</p>}
          </Note>
          <p className="text-xs text-mute">Вероятность вспомнить до повтора: {Math.round(retrievability(card) * 100)}%</p>
          <Btn className="w-full" onClick={() => onDone(res.score)}>Дальше</Btn>
        </div>
      )}
    </Card>
  )
}

function SelfRate({ onRate, reveal }: { onRate: (r: number) => void; reveal: React.ReactNode }) {
  const [shown, setShown] = useState(false)
  if (!shown) return <Btn variant="soft" onClick={() => setShown(true)}>Вспомнила — показать ответ</Btn>
  return (
    <div className="space-y-3">{reveal}
      <div className="grid grid-cols-4 gap-1.5 text-sm">
        <Btn variant="danger" onClick={() => onRate(Rating.Again)}>Не помню</Btn><Btn variant="ghost" onClick={() => onRate(Rating.Hard)}>Трудно</Btn><Btn variant="ghost" onClick={() => onRate(Rating.Good)}>Хорошо</Btn><Btn variant="ghost" onClick={() => onRate(Rating.Easy)}>Легко</Btn>
      </div>
    </div>
  )
}
