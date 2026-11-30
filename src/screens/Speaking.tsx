import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp, useSession } from '../core/app'
import { db, now, uid } from '../core/db'
import type { Lang } from '../core/types'
import { AUTHORED_LESSONS } from '../content'
import { LANG_META } from '../content/languages'
import { aiAvailable } from '../ai/client'
import { recordAttempt } from '../learning/progress'
import { browserSttSupported, recorderSupported, speak, ttsSupported } from '../voice/voice'
import { Btn, Card, Header, Note, Page, Seg } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { SpeakEx } from '../ui/Exercise'
import { ChatView } from './Tutor'

export const SCENARIOS = ['Знакомство', 'Свидание', 'Ресторан', 'Аэропорт', 'Отель', 'Магазин', 'У врача', 'Собеседование', 'Рабочая встреча', 'Переговоры', 'Конфликт', 'Путешествие', 'Общение с друзьями', 'Телефонный разговор', 'Обсуждение новостей']

export default function Speaking() {
  const { lang, setLang } = useApp()
  const [sp] = useSearchParams()
  useEffect(() => { const l = sp.get('lang') as Lang | null; if (l) setLang(l) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [ai, setAi] = useState<boolean | null>(null)
  const [chat, setChat] = useState<string | null>(null)
  const [tab, setTab] = useState<'talk' | 'shadow' | 'analyze'>('talk')
  useEffect(() => { aiAvailable().then(setAi) }, [])

  const start = async (mode: string, title: string) => {
    const id = uid()
    await db.chats.put({ id, lang, mode, title, at: now(), updatedAt: now(), messages: [{ role: 'user', text: mode === 'examiner' ? '(Задай мне неожиданный вопрос без подготовки.)' : `(Начни ситуацию «${title}». Ты начинаешь первым.)`, at: now() }] })
    setChat(id)
  }
  if (chat) return <ChatView id={chat} voice onBack={() => setChat(null)} />

  return (
    <>
      <Header title="Разговорная практика" back right={<LangSwitch />} />
      <Page className="space-y-4">
        <Seg value={tab} onChange={setTab} options={[{ v: 'talk', l: 'Диалоги' }, { v: 'shadow', l: 'Shadowing' }, { v: 'analyze', l: 'Анализ речи' }]} />
        <Capabilities ai={!!ai} />
        {tab === 'talk' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Card onClick={ai ? () => start('partner', 'Свободный разговор') : undefined} className={ai ? '' : 'opacity-50'}><p className="font-medium">Свободный разговор</p><p className="text-xs text-mute">любая тема, голосом</p></Card>
              <Card onClick={ai ? () => start('examiner', 'Спонтанная речь') : undefined} className={ai ? '' : 'opacity-50'}><p className="font-medium">Спонтанная речь</p><p className="text-xs text-mute">неожиданные вопросы без подготовки</p></Card>
            </div>
            <p className="text-sm font-medium text-mute">Ситуации</p>
            <div className="flex flex-wrap gap-2">{SCENARIOS.map((s) => <Btn key={s} variant="ghost" disabled={!ai} onClick={() => start('native', s)}>{s}</Btn>)}</div>
            <p className="text-xs text-mute">Режим исправлений настраивается для каждого языка в «Мои языки». В конце разговора — отчёт с ошибками и упражнениями.</p>
          </>
        )}
        {tab === 'shadow' && <Shadowing lang={lang} ai={!!ai} />}
        {tab === 'analyze' && <Analyze lang={lang} ai={!!ai} />}
      </Page>
    </>
  )
}

function Capabilities({ ai }: { ai: boolean }) {
  return (
    <Note tone={ai ? 'accent' : 'warn'}>
      <span className="block">Озвучка: {ttsSupported() ? 'голоса устройства' : 'недоступна'}{ai ? ' (или Gemini TTS в настройках)' : ''}.</span>
      <span className="block">Распознавание: {browserSttSupported() ? 'браузер (на iPhone нужен включённый Siri/Диктовка)' : 'браузерное недоступно'}{recorderSupported() && ai ? '; запись → Gemini' : ''}.</span>
      {!ai && <span className="block">Голосовые диалоги и разбор речи требуют подключённого AI (Настройки → AI и голос).</span>}
    </Note>
  )
}

function Shadowing({ lang, ai }: { lang: Lang; ai: boolean }) {
  useSession(lang, 'voice')
  const lines = useMemo(() => AUTHORED_LESSONS.filter((l) => l.lang === lang).flatMap((l) => [...(l.dialogue?.lines.map((d) => d.t) ?? []), ...l.examples.map((e) => e.t)]).filter((t) => t.split(' ').length >= 2), [lang])
  const [i, setI] = useState(0)
  const [rate, setRate] = useState(1)
  const [done, setDone] = useState(false)
  if (!lines.length) return <Note>Для этого языка пока нет фраз из уроков — пройди первый урок, и они появятся.</Note>
  const t = lines[i % lines.length]
  return (
    <Card className="space-y-3">
      <p className="text-xs text-mute">Фраза {i % lines.length + 1} из {lines.length}. Слушай → сразу повторяй вслух, копируя ритм и интонацию.</p>
      <p dir={LANG_META[lang].dir} className={`text-xl ${lang === 'ar' ? 'ar' : ''}`}>{t}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Btn variant="soft" onClick={() => speak(t, lang, rate)}>▶︎ Образец</Btn>
        <Seg value={String(rate)} onChange={(v) => setRate(Number(v))} options={[{ v: '0.7', l: '0.7×' }, { v: '0.85', l: '0.85×' }, { v: '1', l: '1×' }]} />
      </div>
      <SpeakEx key={t} lang={lang} prompt="Повтори фразу как диктор" target={t} aiOk={ai} done={done} onGraded={async (score, _x, v) => { setDone(true); await recordAttempt({ lang, exType: 'speak', skill: 'pronunciation', score, hint: false, ms: 0, at: Date.now(), verified: v }) }} />
      <Btn variant="ghost" onClick={() => { setI(i + 1); setDone(false) }}>Следующая фраза</Btn>
    </Card>
  )
}

function Analyze({ lang, ai }: { lang: Lang; ai: boolean }) {
  const [done, setDone] = useState(false)
  const [n, setN] = useState(0)
  const topics = ['Расскажи о своей работе', 'Опиши свой идеальный выходной', 'Что ты думаешь о работе из дома?', 'Расскажи о последней поездке', 'Как ты учишь языки?']
  if (!ai) return <Note>Анализ речи (ошибки, произношение, беглость, паузы, слова-паразиты) работает через Gemini — подключи AI в настройках.</Note>
  return (
    <Card className="space-y-3">
      <p className="font-medium">{topics[n % topics.length]}</p>
      <p className="text-xs text-mute">Говори 30–90 секунд. Оценка делается AI по записи и не заменяет фонетическую экспертизу — ограничения будут указаны в отчёте.</p>
      <SpeakEx key={n} lang={lang} prompt={topics[n % topics.length]} aiOk={ai} done={done} onGraded={async (score, _t, v) => { setDone(true); await recordAttempt({ lang, exType: 'speak', skill: 'speaking', score, hint: false, ms: 0, at: Date.now(), verified: v }) }} />
      <Btn variant="ghost" onClick={() => { setN(n + 1); setDone(false) }}>Другая тема</Btn>
    </Card>
  )
}
