import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp, useSession } from '../core/app'
import { db, getSetting, now, uid } from '../core/db'
import type { Lang } from '../core/types'
import { cefrLabel } from '../core/types'
import { AUTHORED_LESSONS } from '../content'
import { LANG_META } from '../content/languages'
import { aiAvailable } from '../ai/client'
import { readingText } from '../ai/prompts'
import { recordAttempt } from '../learning/progress'
import { speak, stopSpeaking } from '../voice/voice'
import { Btn, Card, Empty, Header, Note, Page, Pill, Seg, Sheet } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { WordText } from '../ui/words'

interface Text { id: string; lang: Lang; title: string; text: string; translation?: string; questions?: { q: string; opts: string[]; a: number }[]; level?: string; source: 'ai' | 'own' | 'lesson'; url?: string }

const INTERESTS = ['психология', 'IT и продукт', 'бизнес-анализ', 'финансы', 'отношения', 'путешествия', 'спорт', 'повседневная жизнь']

export default function Reading() {
  const { lang, setLang, profile } = useApp()
  const [sp] = useSearchParams()
  useEffect(() => { const l = sp.get('lang') as Lang | null; if (l) setLang(l) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<Text | null>(null)
  const [adding, setAdding] = useState<'none' | 'ai' | 'own'>('none')
  const [ai, setAi] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  const saved = useLiveQuery(async () => (await db.aiCache.where('kind').equals('reading').toArray()).map((r) => ({ ...(r.data as Text), id: r.id })).filter((t) => t.lang === lang), [lang], [])
  const lessonTexts: Text[] = AUTHORED_LESSONS.filter((l) => l.lang === lang && l.dialogue).map((l) => ({ id: l.id, lang, title: l.dialogue!.title, text: l.dialogue!.lines.map((x) => `${x.who}: ${x.t}`).join('\n'), translation: l.dialogue!.lines.map((x) => `${x.who}: ${x.tr}`).join('\n'), source: 'lesson' }))
  if (open) return <Reader t={open} onClose={() => setOpen(null)} />
  return (
    <>
      <Header title="Чтение и аудирование" back right={<LangSwitch />} />
      <Page className="space-y-4">
        <div className="flex gap-2">
          <Btn disabled={!ai} onClick={() => setAdding('ai')}>Новый текст по интересам</Btn>
          <Btn variant="ghost" onClick={() => setAdding('own')}>Свой текст</Btn>
        </div>
        {!ai && <Note>Генерация текстов требует AI. Свои тексты и тексты из уроков работают без него.</Note>}
        {!saved.length && !lessonTexts.length && <Empty title="Библиотека пуста" text="Добавь свой текст или статью — нажатие на любое слово откроет карточку." />}
        {[...saved.reverse(), ...lessonTexts].map((t) => (
          <Card key={t.id} onClick={() => setOpen(t)}>
            <div className="flex items-center gap-2"><p className="flex-1 font-medium">{t.title}</p>{t.level && <Pill tone="accent">{t.level}</Pill>}<Pill>{t.source === 'ai' ? 'AI' : t.source === 'own' ? 'свой' : 'из урока'}</Pill></div>
            <p className="mt-1 line-clamp-2 text-sm text-mute" dir={LANG_META[lang].dir}>{t.text}</p>
          </Card>
        ))}
      </Page>
      {adding !== 'none' && <AddText lang={lang} kind={adding} level={profile?.overall ? cefrLabel(profile.overall) : 'A1'} onClose={(t) => { setAdding('none'); if (t) setOpen(t) }} />}
    </>
  )
}

function AddText({ lang, kind, level, onClose }: { lang: Lang; kind: 'ai' | 'own'; level: string; onClose: (t?: Text) => void }) {
  const [topic, setTopic] = useState(INTERESTS[0])
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { getSetting<string[]>('interests', INTERESTS).then((i) => setTopic(i[0] ?? INTERESTS[0])) }, [])
  const save = async (t: Text) => { await db.aiCache.put({ id: t.id, key: `reading:${t.id}`, kind: 'reading', data: t, at: now(), updatedAt: now() }); onClose(t) }
  return (
    <Sheet open onClose={() => onClose()} title={kind === 'ai' ? 'Текст по интересам' : 'Свой текст'}>
      {kind === 'ai' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <button key={i} onClick={() => setTopic(i)} className={`rounded-full border px-3 py-1 text-sm ${topic === i ? 'border-accent bg-accent-soft' : 'border-line'}`}>{i}</button>)}</div>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full rounded-xl border border-line bg-card px-3 py-2" />
          <p className="text-xs text-mute">Уровень: чуть выше твоего ({level}) — принцип понятного ввода.</p>
          {err && <Note tone="bad">{err}</Note>}
          <Btn disabled={busy} onClick={async () => { setBusy(true); try { const r = await readingText(lang, level, topic); await save({ id: uid(), lang, ...r, level, source: 'ai' }) } catch (e) { setErr((e as Error).message) } setBusy(false) }}>{busy ? 'Пишу текст…' : 'Создать'}</Btn>
        </div>
      ) : (
        <div className="space-y-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название" className="w-full rounded-xl border border-line bg-card px-3 py-2" />
          <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Вставь текст статьи, субтитры, письмо…" dir={LANG_META[lang].dir} className="w-full rounded-xl border border-line bg-card p-3" />
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Ссылка на источник (необязательно)" className="w-full rounded-xl border border-line bg-card px-3 py-2" />
          <Btn disabled={!text.trim()} onClick={() => save({ id: uid(), lang, title: title || text.slice(0, 40), text, source: 'own', url: url || undefined })}>Сохранить</Btn>
        </div>
      )}
    </Sheet>
  )
}

function Reader({ t, onClose }: { t: Text; onClose: () => void }) {
  useSession(t.lang, 'reading')
  const nav = useNavigate()
  const [mode, setMode] = useState<'read' | 'listen'>('read')
  const [tr, setTr] = useState(false)
  const [unknown, setUnknown] = useState(false)
  const [rate, setRate] = useState(1)
  const [reveal, setReveal] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const sentences = t.text.split(/(?<=[.!?؟])\s+|\n+/).filter((s) => s.trim())
  const playAll = async () => { for (const s of sentences) await speak(s, t.lang, rate) }
  useEffect(() => () => stopSpeaking(), [])
  const hidden = mode === 'listen' && !reveal
  return (
    <>
      <Header title={t.title} back={false} right={<button onClick={onClose} className="text-sm text-accent">Закрыть</button>} />
      <Page className="space-y-3">
        <Seg value={mode} onChange={(m) => { setMode(m); setReveal(false) }} options={[{ v: 'read', l: 'Чтение' }, { v: 'listen', l: 'Аудирование' }]} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Btn variant="soft" onClick={playAll}>▶︎ Слушать</Btn><Btn variant="ghost" onClick={stopSpeaking}>■</Btn>
          <Seg value={String(rate)} onChange={(v) => setRate(Number(v))} options={[{ v: '0.75', l: '0.75×' }, { v: '1', l: '1×' }, { v: '1.15', l: '1.15×' }]} />
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          {t.translation && <label className="flex items-center gap-1"><input type="checkbox" checked={tr} onChange={(e) => setTr(e.target.checked)} /> Параллельный перевод</label>}
          <label className="flex items-center gap-1"><input type="checkbox" checked={unknown} onChange={(e) => setUnknown(e.target.checked)} /> Подсветить незнакомые</label>
        </div>
        {hidden ? <Card><p className="text-sm text-mute">Сначала послушай (можно несколько раз), ответь на вопросы, потом открой текст.</p><Btn variant="ghost" className="mt-2" onClick={() => setReveal(true)}>Показать текст</Btn></Card> : (
          <Card className="space-y-2 text-[17px] leading-relaxed">
            {sentences.map((s, i) => <p key={i}><WordText text={s} lang={t.lang} unknown={unknown} /> <button onClick={() => speak(s, t.lang, rate)} className="text-xs text-accent">▶︎</button></p>)}
            {tr && t.translation && <p className="whitespace-pre-wrap border-t border-line pt-2 text-sm text-mute">{t.translation}</p>}
            {t.url && <a href={t.url} target="_blank" rel="noreferrer" className="text-xs text-accent underline">Источник</a>}
          </Card>
        )}
        {!!t.questions?.length && (
          <Card className="space-y-3">
            <p className="font-medium">Вопросы на понимание</p>
            {t.questions.map((q, qi) => (
              <div key={qi}><p className="text-sm">{q.q}</p>
                <div className="mt-1 grid gap-1">{q.opts.map((o, oi) => {
                  const chosen = answers[qi] === oi
                  const st = answers[qi] !== undefined ? (oi === q.a ? 'border-good bg-good/10' : chosen ? 'border-bad bg-bad/10' : '') : ''
                  return <button key={oi} disabled={answers[qi] !== undefined} onClick={() => { setAnswers({ ...answers, [qi]: oi }); recordAttempt({ lang: t.lang, exType: 'listen', skill: mode === 'listen' ? 'listening' : 'reading', score: oi === q.a ? 1 : 0, hint: false, ms: 0, at: Date.now(), verified: 'auto' }) }} className={`rounded-lg border border-line px-3 py-2 text-left text-sm ${st}`}>{o}</button>
                })}</div>
              </div>
            ))}
          </Card>
        )}
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" onClick={() => nav(`/tutor?ctx=${encodeURIComponent(`Давай обсудим этот текст. Задавай мне вопросы по нему, а потом попроси пересказать:\n\n${t.text.slice(0, 1500)}`)}`)}>Обсудить с тьютором</Btn>
          <Btn variant="ghost" onClick={() => nav(`/tutor?ctx=${encodeURIComponent(`Я перескажу текст, исправь мой пересказ и предложи краткое изложение:\n\n${t.text.slice(0, 1500)}`)}`)}>Пересказ</Btn>
        </div>
      </Page>
    </>
  )
}
