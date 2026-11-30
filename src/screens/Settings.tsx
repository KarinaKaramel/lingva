import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { db, getSetting, setSetting } from '../core/db'
import { downloadJson, exportAll, googleClientId, mergeBackup, signIn, signOut, syncNow, type Backup } from '../core/sync'
import { estimateCost } from '../ai/client'
import { LANG_META } from '../content/languages'
import { voicesFor, speak, ttsSupported, browserSttSupported, recorderSupported, rankVoices, voiceQuality, bcp47, QUALITY_LABEL, type VoiceQuality } from '../voice/voice'
import type { SpeechSynthesisVoiceLite } from './settingsTypes'
import { Btn, Card, Header, Note, Page, Seg } from '../ui/kit'

export default function Settings() {
  const { active } = useApp()
  const s = (k: string, d: unknown) => useLiveQuery(() => getSetting(k, d), [k], d) // eslint-disable-line react-hooks/rules-of-hooks
  const user = s('googleUser', null) as { email: string; name: string; picture: string } | null
  const syncEnabled = s('syncEnabled', false) as boolean
  const lastSync = s('lastSync', 0) as number
  const theme = s('theme', 'system') as string
  const uiLang = s('uiLang', 'ru') as string
  const workerUrl = s('workerUrl', '') as string
  const appToken = s('appToken', '') as string
  const economy = s('economy', true) as boolean
  const ttsEngine = s('ttsEngine', 'browser') as string
  const rate = s('ttsRate', 0.95) as number
  const consent = s('aiConsent', false) as boolean
  const month = new Date().toISOString().slice(0, 7)
  const usage = s(`usage:${month}`, { in: 0, out: 0, calls: 0, model: '' }) as { in: number; out: number; calls: number; model: string }
  const reports = useLiveQuery(() => db.aiCache.where('kind').equals('report').toArray(), [], [])
  const [clientId, setClientId] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [quota, setQuota] = useState('')
  useEffect(() => { googleClientId().then(setClientId) }, [])
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted)
    navigator.storage?.estimate?.().then((e) => setQuota(`${((e.usage ?? 0) / 1e6).toFixed(1)} МБ`))
  }, [])

  const run = async (f: () => Promise<string>) => { setBusy(true); setMsg(''); try { setMsg(await f()) } catch (e) { setMsg((e as Error).message) } setBusy(false) }

  return (
    <>
      <Header title="Настройки" back />
      <Page className="space-y-4">
        {msg && <Note>{msg}</Note>}

        <Card className="space-y-3">
          <p className="font-medium">Аккаунт Google</p>
          {user ? (
            <div className="flex items-center gap-3">{user.picture && <img src={user.picture} alt="" className="h-9 w-9 rounded-full" referrerPolicy="no-referrer" />}<div className="flex-1"><p>{user.name}</p><p className="text-xs text-mute">{user.email}</p></div><Btn variant="ghost" onClick={() => run(async () => { await signOut(); return 'Вы вышли. Данные на устройстве сохранены.' })}>Выйти</Btn></div>
          ) : <Btn disabled={busy || !clientId} onClick={() => run(async () => { const u = await signIn(); return `Вход выполнен: ${u.email}` })}>Войти через Google</Btn>}
          <label className="block text-xs text-mute">Google OAuth Client ID
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} onBlur={() => setSetting('googleClientId', clientId.trim())} placeholder="xxxx.apps.googleusercontent.com" className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink" />
          </label>
          <p className="text-xs text-mute">Вход нужен только для синхронизации. Учебные данные по умолчанию хранятся на устройстве.</p>
        </Card>

        <Card className="space-y-3">
          <p className="font-medium">Синхронизация и резервные копии</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={syncEnabled} disabled={!user} onChange={(e) => setSetting('syncEnabled', e.target.checked)} /> Синхронизировать через скрытую папку приложения в Google Drive</label>
          {syncEnabled && <Btn variant="soft" disabled={busy} onClick={() => run(async () => { const r = await syncNow(true); return `Синхронизировано. Получено изменений: ${r.pulled}.` })}>Синхронизировать сейчас</Btn>}
          {!!lastSync && <p className="text-xs text-mute">Последняя синхронизация: {new Date(lastSync).toLocaleString('ru-RU')}</p>}
          <div className="flex flex-wrap gap-2">
            <Btn variant="ghost" onClick={async () => { downloadJson(await exportAll(), `lingva-backup-${new Date().toISOString().slice(0, 10)}.json`); await setSetting('lastExport', Date.now()) }}>Скачать копию</Btn>
            <label className="inline-flex cursor-pointer items-center rounded-xl border border-line px-4 py-2.5 text-[15px]">Восстановить из файла
              <input type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => { const b = JSON.parse(await f.text()) as Backup; const n = await mergeBackup(b, 'merge'); return `Восстановлено записей: ${n} (объединено с текущими данными).` }) }} />
            </label>
          </div>
          <p className="text-xs text-mute">Хранилище: {quota || '—'} · защита от автоочистки браузером: {persisted == null ? 'неизвестно' : persisted ? 'включена' : 'не предоставлена — делай копии или включи синхронизацию'}.</p>
        </Card>

        <Card className="space-y-3">
          <p className="font-medium">AI и голос</p>
          <label className="block text-xs text-mute">Адрес Cloudflare Worker
            <input value={workerUrl} onChange={(e) => setSetting('workerUrl', e.target.value.trim())} placeholder="https://lingva-ai.karishechka2000.workers.dev (по умолчанию)" className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink" />
          </label>
          <label className="block text-xs text-mute">Токен приложения (необязательно, если задан APP_TOKEN в Worker)
            <input type="password" value={appToken} onChange={(e) => setSetting('appToken', e.target.value.trim())} className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink" />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={economy} onChange={(e) => setSetting('economy', e.target.checked)} /> Экономичный режим (самая дешёвая модель, меньше контекста)</label>
          <p className="text-xs text-mute">Ключ Gemini хранится только в секретах Worker, не в приложении. В этом месяце: {usage.calls} запросов, ≈{(usage.in / 1000).toFixed(0)}k/{(usage.out / 1000).toFixed(0)}k токенов, ≈${estimateCost(usage).toFixed(3)} по прайсу платного уровня.</p>
          {consent && <Btn variant="ghost" onClick={() => setSetting('aiConsent', false)}>Отозвать согласие на отправку данных в AI</Btn>}
          <div><p className="mb-1 text-xs text-mute">Озвучка</p><Seg value={ttsEngine} onChange={(v) => setSetting('ttsEngine', v)} options={[{ v: 'browser', l: 'Голоса устройства (бесплатно)' }, { v: 'gemini', l: 'Gemini TTS (платно, ~10 фраз/день бесплатно)' }]} /></div>
          <div><p className="mb-1 text-xs text-mute">Скорость речи</p><Seg value={String(rate)} onChange={(v) => setSetting('ttsRate', Number(v))} options={['0.75', '0.85', '0.95', '1.1'].map((x) => ({ v: x, l: `${x}×` }))} /></div>
          {active.map((p) => <VoicePick key={p.lang} lang={p.lang} />)}
          <VoiceHelp />
          <p className="text-xs text-mute">Этот браузер: озвучка {ttsSupported() ? 'есть' : 'нет'} · распознавание {browserSttSupported() ? 'есть' : 'нет'} · запись {recorderSupported() ? 'есть' : 'нет'}. Аудиозаписи не сохраняются на устройстве и в облаке.</p>
        </Card>

        <Card className="space-y-3">
          <p className="font-medium">Интерфейс</p>
          <div><p className="mb-1 text-xs text-mute">Тема</p><Seg value={theme} onChange={(v) => setSetting('theme', v)} options={[{ v: 'system', l: 'Как в системе' }, { v: 'light', l: 'Светлая' }, { v: 'dark', l: 'Тёмная' }]} /></div>
          <div><p className="mb-1 text-xs text-mute">Язык интерфейса</p><Seg value={uiLang} onChange={(v) => setSetting('uiLang', v)} options={[{ v: 'ru', l: 'Русский' }, { v: 'uk', l: 'Українська (частково)' }]} /></div>
          <p className="text-xs text-mute">Полное погружение (тьютор только на изучаемом языке) включается для каждого языка в «Мои языки».</p>
        </Card>

        {!!reports.length && (
          <Card className="space-y-1">
            <p className="font-medium">Сообщения об ошибках в уроках</p>
            {reports.map((r) => { const d = r.data as { lessonId: string; text: string }; return <p key={r.id} className="text-sm">{d.lessonId}: {d.text}</p> })}
            <Btn variant="ghost" onClick={async () => downloadJson(reports.map((r) => r.data), 'lingva-reports.json')}>Экспорт для исправления</Btn>
          </Card>
        )}

        <Card className="space-y-2">
          <p className="font-medium text-bad">Удаление данных</p>
          <Btn variant="danger" onClick={async () => {
            if (!confirm('Удалить все учебные данные на этом устройстве? Сначала сохрани копию.')) return
            await db.delete(); location.reload()
          }}>Удалить все данные на устройстве</Btn>
          <p className="text-xs text-mute">Копия в Google Drive при этом не удаляется — её можно удалить в Google Drive → Настройки → Управление приложениями.</p>
        </Card>
        <p className="text-center text-xs text-mute">lingva · версия {__APP_VERSION__}</p>
      </Page>
    </>
  )
}

function VoicePick({ lang }: { lang: import('../core/types').Lang }) {
  const [voices, setVoices] = useState<(SpeechSynthesisVoiceLite & { q: VoiceQuality })[]>([])
  const cur = useLiveQuery(() => getSetting(`voice:${lang}`, ''), [lang], '')
  useEffect(() => {
    (async () => {
      const code = await bcp47(lang)
      const ranked = rankVoices(await voicesFor(lang), code).filter((v) => voiceQuality(v) !== 'novelty')
      setVoices(ranked.map((x) => ({ voiceURI: x.voiceURI, name: x.name, lang: x.lang, q: voiceQuality(x) })))
    })()
  }, [lang])
  const best = voices[0]
  const weak = !best || best.q === 'standard'
  return (
    <div className="space-y-1 text-sm">
      <div className="flex items-center gap-2">
        <span className="w-24">{LANG_META[lang].name}</span>
        {voices.length ? (
          <select value={cur} onChange={(e) => setSetting(`voice:${lang}`, e.target.value)} className="min-w-0 flex-1 rounded-xl border border-line bg-card px-2 py-1.5">
            <option value="">Авто: {best?.name} ({QUALITY_LABEL[best!.q]})</option>
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang} · {QUALITY_LABEL[v.q]}</option>)}
          </select>
        ) : <span className="flex-1 text-xs text-warn">нет голоса в системе — установи в настройках устройства</span>}
        <button className="text-accent" aria-label="Прослушать" onClick={() => speak(SAMPLE[lang], lang)}>▶︎</button>
      </div>
      {weak && <p className="pl-26 text-xs text-warn">Есть только обычный голос — скачай голос «высокого качества» (инструкция ниже), он бесплатный.</p>}
    </div>
  )
}

const SAMPLE: Record<string, string> = {
  en: 'Hi! I have been learning English for a while, and it is getting easier.',
  de: 'Hallo! Ich lerne seit einiger Zeit Deutsch, und es wird immer leichter.',
  es: '¡Hola! Llevo un tiempo aprendiendo español y cada vez me resulta más fácil.',
  pl: 'Cześć! Uczę się polskiego od jakiegoś czasu i jest coraz łatwiej.',
  ar: 'مرحبا! أتعلم اللغة العربية منذ فترة، وأصبحت أسهل.',
}

function VoiceHelp() {
  return (
    <details className="rounded-xl bg-accent-soft p-3 text-sm">
      <summary className="cursor-pointer font-medium">Как сделать голос естественным бесплатно</summary>
      <div className="mt-2 space-y-2">
        <p><b>iPhone:</b> Настройки → Универсальный доступ → Устный контент → Голоса → выбери язык (English, Deutsch, Español, Polski, العربية) → скачай голоса с пометкой «высокое качество» или «улучшенный». Они бесплатные и работают без интернета.</p>
        <p><b>Mac:</b> Системные настройки → Универсальный доступ → Устный контент → Системный голос → «Управлять голосами…» → отметь голоса «высокого качества» нужных языков.</p>
        <p><b>Chrome на Mac:</b> онлайн-голоса Google (например «Google Deutsch») тоже бесплатны и звучат естественно.</p>
        <p>После скачивания перезапусти приложение — lingva сама выберет лучший голос для каждого языка (режим «Авто»).</p>
      </div>
    </details>
  )
}
