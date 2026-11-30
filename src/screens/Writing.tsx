import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp, useSession } from '../core/app'
import { db, now, uid, type Writing as W } from '../core/db'
import { LANG_META } from '../content/languages'
import { aiAvailable } from '../ai/client'
import { reviewWriting } from '../ai/prompts'
import { logError, recordAttempt } from '../learning/progress'
import { Btn, Card, Header, Note, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { CharBar, WritingReviewView } from '../ui/Exercise'

const TASKS = [
  'Повседневное сообщение другу: предложи встретиться на выходных',
  'Деловое письмо: попроси коллегу прислать данные к пятнице',
  'Переписка в мессенджере: перенеси встречу и извинись',
  'Пост в соцсети о недавней поездке',
  'Опиши вчерашний день',
  'Аргументация: работа из дома — за и против',
  'Эссе (150+ слов): как технологии меняют обучение',
  'Профессиональная документация: опиши требования к функции «сброс пароля»',
  'Ответ на конфликтное сообщение клиента — вежливо и твёрдо',
  'Формальное и неформальное обращение: поздравь руководителя и друга',
]

export default function Writing() {
  const { lang } = useApp()
  useSession(lang, 'writing')
  const [task, setTask] = useState<string | null>(null)
  const [custom, setCustom] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState<W | null>(null)
  const [ai, setAi] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  const history = useLiveQuery(() => db.writings.where('lang').equals(lang).reverse().sortBy('at'), [lang], [])
  const rtl = LANG_META[lang].dir === 'rtl'

  const submit = async () => {
    setBusy(true); setErr('')
    const row: W = { id: uid(), lang, prompt: task!, text, at: now(), updatedAt: now() }
    try {
      if (ai) {
        row.review = await reviewWriting(lang, task!, text)
        for (const n of row.review.notes) if (n.type !== 'style') await logError({ lang, type: n.type, prompt: task!, given: n.frag, correct: n.fix, explanation: n.why })
        await recordAttempt({ lang, exType: 'write', skill: 'writing', score: row.review.score ?? 0.7, hint: false, ms: 0, at: Date.now(), verified: 'ai' })
      }
      await db.writings.put(row)
      setOpen(row); setTask(null); setText('')
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }

  if (open) return (
    <>
      <Header title="Разбор текста" back={false} right={<button className="text-sm text-accent" onClick={() => setOpen(null)}>Закрыть</button>} />
      <Page className="space-y-3">
        <p className="text-sm text-mute">{open.prompt}</p>
        {open.review ? <WritingReviewView r={open.review} original={open.text} lang={lang} /> : <><p dir={rtl ? 'rtl' : undefined} className="whitespace-pre-wrap rounded-xl bg-card p-3">{open.text}</p><Note>Текст сохранён без проверки (AI не подключён).</Note></>}
      </Page>
    </>
  )

  return (
    <>
      <Header title="Письменная практика" back right={<LangSwitch />} />
      <Page className="space-y-4">
        {!task ? (
          <>
            {!ai && <Note tone="warn">Без AI тексты сохраняются, но не проверяются. Подключи AI для исправлений и вариантов «как носитель / формально / разговорно».</Note>}
            <Card className="!p-0">{TASKS.map((t) => <button key={t} onClick={() => setTask(t)} className="block w-full border-b border-line/70 px-4 py-3 text-left last:border-0">{t}</button>)}</Card>
            <div className="flex gap-2"><input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Своё задание…" className="flex-1 rounded-xl border border-line bg-card px-3 py-2" /><Btn disabled={!custom.trim()} onClick={() => setTask(custom.trim())}>Писать</Btn></div>
            {!!history.length && <div><p className="mb-2 text-sm font-medium text-mute">Мои тексты — история и прогресс</p>
              <Card className="!p-0">{history.map((h) => <button key={h.id} onClick={() => setOpen(h)} className="flex w-full items-center gap-2 border-b border-line/70 px-4 py-3 text-left last:border-0"><span className="min-w-0 flex-1 truncate">{h.prompt}</span>{h.review?.score != null && <Pill tone={h.review.score >= 0.8 ? 'good' : 'warn'}>{Math.round(h.review.score * 100)}%</Pill>}<span className="text-xs text-mute">{new Date(h.at).toLocaleDateString('ru-RU')}</span></button>)}</Card>
            </div>}
          </>
        ) : (
          <Card className="space-y-3">
            <p className="font-medium">{task}</p>
            <textarea autoFocus rows={10} dir={rtl ? 'rtl' : undefined} value={text} onChange={(e) => setText(e.target.value)} className={`w-full rounded-xl border border-line bg-card p-3 ${rtl ? 'ar' : ''}`} />
            <CharBar lang={lang} onChar={(c) => setText(text + c)} />
            <p className="text-xs text-mute">{text.trim() ? text.trim().split(/\s+/).length : 0} слов</p>
            {err && <Note tone="bad">{err}</Note>}
            <div className="flex gap-2"><Btn variant="ghost" onClick={() => setTask(null)}>Отмена</Btn><Btn className="flex-1" disabled={busy || text.trim().split(/\s+/).length < 5} onClick={submit}>{busy ? 'Проверяю…' : ai ? 'Проверить' : 'Сохранить'}</Btn></div>
          </Card>
        )}
      </Page>
    </>
  )
}
