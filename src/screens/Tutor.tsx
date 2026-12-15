import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSearchParams } from 'react-router-dom'
import { useApp, useSession } from '../core/app'
import { db, now, uid, type Chat } from '../core/db'
import type { Lang } from '../core/types'
import { LANG_META } from '../content/languages'
import { aiAvailable } from '../ai/client'
import { TUTOR_MODES, talkReport, transcribe, tutorTurn } from '../ai/prompts'
import { logError } from '../learning/progress'
import { browserSttSupported, listenBrowser, record, recorderSupported, speak } from '../voice/voice'
import { Btn, Card, Header, Note, Page, Spinner } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { Md } from '../ui/Md'
import { CharBar } from '../ui/Exercise'

const MODE_NAME: Record<string, string> = {
  teacher: 'Преподаватель', partner: 'Собеседник', examiner: 'Экзаменатор', grammar: 'Грамматика', pronunciation: 'Произношение',
  mentor: 'Наставник', editor: 'Редактор', native: 'Носитель (ролевая игра)',
}

export default function Tutor() {
  const { lang } = useApp()
  const [sp] = useSearchParams()
  const [ai, setAi] = useState<boolean | null>(null)
  const [chatId, setChatId] = useState<string | null>(null)
  const chats = useLiveQuery(() => db.chats.where('lang').equals(lang).reverse().sortBy('at'), [lang], [])
  useEffect(() => { aiAvailable().then(setAi) }, [])
  useEffect(() => { setChatId(null) }, [lang])

  const startChat = async (mode: string, scenario?: string, firstMsg?: string) => {
    const c: Chat = { id: uid(), lang, mode, title: scenario ?? MODE_NAME[mode], at: now(), updatedAt: now(), messages: firstMsg ? [{ role: 'user', text: firstMsg, at: now() }] : [] }
    await db.chats.put(c)
    setChatId(c.id)
  }
  useEffect(() => { const ctx = sp.get('ctx'); if (ctx && ai) startChat('teacher', 'Обсуждение текста', ctx) }, [ai]) // eslint-disable-line react-hooks/exhaustive-deps

  if (chatId) return <ChatView id={chatId} onBack={() => setChatId(null)} />
  return (
    <>
      <Header title="AI-тьютор" sub="знает твой уровень, темы и типичные ошибки" back right={<LangSwitch />} />
      <Page className="space-y-4">
        {ai === false && <Note tone="warn">AI не подключён. Разверни Cloudflare Worker (инструкция в README, ≈10 минут) и укажи адрес в Настройках → AI и голос.</Note>}
        <div className="grid grid-cols-2 gap-2">
          {Object.keys(TUTOR_MODES).map((m) => (
            <Card key={m} onClick={ai ? () => startChat(m) : undefined} className={ai ? '' : 'opacity-50'}>
              <p className="font-medium">{MODE_NAME[m]}</p><p className="text-xs text-mute">{TUTOR_MODES[m].split(':')[1]}</p>
            </Card>
          ))}
        </div>
        {!!chats.length && (
          <div><p className="mb-2 text-sm font-medium text-mute">История</p>
            <Card className="!p-0">{chats.slice(0, 20).map((c) => (
              <button key={c.id} onClick={() => setChatId(c.id)} className="flex w-full justify-between border-b border-line/70 px-4 py-3 text-left last:border-0"><span>{c.title}</span><span className="text-xs text-mute">{new Date(c.at).toLocaleDateString('ru-RU')} · {c.messages.length}</span></button>
            ))}</Card>
          </div>
        )}
      </Page>
    </>
  )
}

export function ChatView({ id, onBack, voice = false }: { id: string; onBack: () => void; voice?: boolean }) {
  const chat = useLiveQuery(() => db.chats.get(id), [id])
  const profile = useLiveQuery(() => chat ? db.profiles.get(chat.lang) : undefined, [chat?.lang])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [report, setReport] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  useSession((chat?.lang ?? 'en') as Lang, voice ? 'voice' : 'tutor')
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [chat?.messages.length, busy])
  // the first message may come from elsewhere (e.g. reading screen)
  useEffect(() => { if (chat && chat.messages.length === 1 && chat.messages[0].role === 'user') reply(chat) }, [chat?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!chat) return <Spinner />
  const lang = chat.lang
  const rtl = LANG_META[lang].dir === 'rtl'

  async function reply(c: Chat) {
    setBusy(true); setErr('')
    try {
      const r = await tutorTurn(c.lang, c.mode, c.messages, { correction: profile?.correction ?? 'afterTurn', immersion: !!profile?.immersion, scenario: c.mode === 'native' || c.title !== MODE_NAME[c.mode] ? c.title : undefined })
      const msgs = [...c.messages]
      const last = msgs[msgs.length - 1]
      if (last?.role === 'user' && r.corrections?.length) {
        msgs[msgs.length - 1] = { ...last, corrections: r.corrections }
        for (const k of r.corrections) if (k.kind === 'error') await logError({ lang: c.lang, type: 'grammar', prompt: `Реплика: ${last.text}`, given: k.frag, correct: k.fix, explanation: k.why })
      }
      msgs.push({ role: 'tutor', text: r.reply, at: now() })
      await db.chats.put({ ...c, messages: msgs, at: now(), updatedAt: now() })
      if (voice) speak(r.reply.replace(/\([^)]*\)/g, ''), c.lang).catch(() => {})
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const send = async (t: string) => {
    if (!t.trim()) return
    const c = { ...chat, messages: [...chat.messages, { role: 'user' as const, text: t.trim(), at: now() }] }
    await db.chats.put(c)
    setText('')
    await reply(c)
  }
  const showCorrections = profile?.correction !== 'afterTalk' && profile?.correction !== 'none'

  return (
    <>
      <Header title={chat.title} sub={LANG_META[lang].name} back={false} right={<button onClick={onBack} className="text-sm text-accent">Закрыть</button>} />
      <Page className="space-y-3 !pb-52">
        {!chat.messages.length && <Note>Начни разговор — можно на изучаемом языке или спросить по-русски.</Note>}
        {chat.messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.role === 'user' ? 'bg-accent text-paper' : 'bg-card border border-line'}`}>
              {m.role === 'tutor'
                ? <div dir={rtl ? 'auto' : undefined}><Md text={m.text} /><button onClick={() => speak(m.text, lang)} className="text-xs text-accent">▶︎ озвучить</button></div>
                : <p dir="auto">{m.text}</p>}
              {showCorrections && m.corrections?.map((k, j) => (
                <p key={j} className={`mt-1 rounded-lg px-2 py-1 text-xs ${m.role === 'user' ? 'bg-paper/20' : ''}`}>{k.kind === 'error' ? '✗' : '≈ стиль:'} <del>{k.frag}</del> → <b>{k.fix}</b> — {k.why}</p>
              ))}
            </div>
          </div>
        ))}
        {busy && <Spinner label="Тьютор печатает…" />}
        {err && <Note tone="bad">{err}</Note>}
        {report && <Card><Md text={report} /></Card>}
        <div ref={endRef} />
      </Page>
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 pt-2 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          {voice ? <VoiceInput lang={lang} disabled={busy} onText={send} /> : (
            <form onSubmit={(e) => { e.preventDefault(); send(text) }} className="flex gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} dir="auto" placeholder="Сообщение…" className="flex-1 rounded-xl border border-line bg-card px-3 py-2.5" />
              <Btn type="submit" disabled={busy || !text.trim()}>↑</Btn>
            </form>
          )}
          {!voice && <CharBar lang={lang} onChar={(c) => setText(text + c)} />}
          <div className="flex justify-end py-1"><button disabled={busy || chat.messages.length < 4} onClick={async () => { setBusy(true); try { const r = await talkReport(lang, chat.messages.map((m) => `${m.role === 'user' ? 'Ученица' : 'Тьютор'}: ${m.text}`).join('\n')); setReport(r); await db.chats.put({ ...chat, report: r, updatedAt: now() }) } catch (e) { setErr((e as Error).message) } setBusy(false) }} className="text-xs text-accent disabled:opacity-40">Завершить и получить отчёт</button></div>
        </div>
      </div>
    </>
  )
}


export function VoiceInput({ lang, disabled, onText }: { lang: Lang; disabled: boolean; onText: (t: string) => void }) {
  const [rec, setRec] = useState<null | { kind: 'browser'; s: { stop: () => void; done: Promise<string> } } | { kind: 'ai'; s: { stop: () => Promise<{ mime: string; data: string }> } }>(null)
  const [partial, setPartial] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [engine, setEngine] = useState<'browser' | 'ai'>(browserSttSupported() ? 'browser' : 'ai')
  const start = async () => {
    setErr(''); setPartial('')
    try {
      if (engine === 'browser' && browserSttSupported()) setRec({ kind: 'browser', s: listenBrowser(lang, setPartial) })
      else if (recorderSupported()) setRec({ kind: 'ai', s: await record() })
      else setErr('Нет доступа к микрофону в этом браузере.')
    } catch (e) { setErr((e as Error).message || 'Нет доступа к микрофону.') }
  }
  const stop = async () => {
    if (!rec) return
    setBusy(true)
    try {
      if (rec.kind === 'browser') { rec.s.stop(); const t = await rec.s.done; setRec(null); if (t) onText(t) }
      else { const a = await rec.s.stop(); setRec(null); const t = await transcribe(lang, a); if (t.trim()) onText(t.trim()) }
    } catch (e) { setErr((e as Error).message); setRec(null) }
    setBusy(false)
  }
  return (
    <div className="space-y-1">
      {partial && rec && <p className="text-sm text-mute">{partial}</p>}
      <div className="flex items-center gap-2">
        {rec ? <Btn variant="danger" className="flex-1" onClick={stop}>■ Отправить</Btn> : <Btn className="flex-1" disabled={disabled || busy} onClick={start}>{busy ? 'Распознаю…' : '● Говорить'}</Btn>}
        <select value={engine} onChange={(e) => setEngine(e.target.value as 'browser' | 'ai')} className="rounded-xl border border-line bg-card px-2 py-2 text-xs">
          {browserSttSupported() && <option value="browser">Распознавание браузера (бесплатно)</option>}
          <option value="ai">Запись → Gemini (точнее)</option>
        </select>
      </div>
      {err && <p className="text-xs text-bad">{err}</p>}
    </div>
  )
}

