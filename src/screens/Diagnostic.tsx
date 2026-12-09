import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db, now, uid, type Diagnostic as Diag } from '../core/db'
import { updateProfile, useSession } from '../core/app'
import type { Cefr, Lang, Skill } from '../core/types'
import { CEFR, cefrIndex, cefrLabel, SKILL_LABEL } from '../core/types'
import { LANG_META } from '../content/languages'
import { CURRICULA } from '../content'
import { DICTATIONS, YESNO } from '../content/placement'
import { aiAvailable } from '../ai/client'
import { levelFromSample, analyzeSpeech } from '../ai/prompts'
import { answer, nextItem, startPlacement, type PlacementState } from '../learning/placement'
import { computeDiagnosis, type DState, type Section } from '../learning/diagnosis'
import { dictationScore } from '../learning/grading'
import { recordAttempt } from '../learning/progress'
import { record, recorderSupported, speak } from '../voice/voice'
import { Bar, Btn, Card, Header, Note, Page, Pill, Seg, Spinner } from '../ui/kit'
import { Exercise } from '../ui/Exercise'

const SECTION_LABEL: Record<Section, string> = { placement: 'Грамматика, лексика, чтение (адаптивно)', yesno: 'Словарный запас (да/нет)', dictation: 'Аудирование и диктант', writing: 'Письмо', speaking: 'Устная речь' }


export default function Diagnostic() {
  const { lang = 'en' } = useParams() as { lang: Lang }
  const nav = useNavigate()
  useSession(lang, 'diagnostic')
  const [mode, setMode] = useState<'quick' | 'deep'>('quick')
  const [diag, setDiag] = useState<Diag | null>(null)
  const [section, setSection] = useState<Section | null>(null)
  const [ai, setAi] = useState(false)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  // resume an unfinished diagnostic
  useEffect(() => { db.diagnostics.where('lang').equals(lang).filter((d) => !d.finished).last().then((d) => d && setDiag(d)) }, [lang])

  const sections: Section[] = useMemo(() => {
    const s: Section[] = ['placement']
    if (YESNO[lang]) s.push('yesno')
    if ((diag?.mode ?? mode) === 'deep') s.push('dictation', 'writing', 'speaking')
    return s
  }, [lang, mode, diag?.mode])

  const begin = async () => {
    const p = await db.profiles.get(lang)
    const d: Diag = { id: uid(), lang, mode, at: now(), finished: false, sectionsDone: [], skills: {}, untested: [], state: { placement: startPlacement(lang, p?.selfLevel ?? 'A2') } as DState, updatedAt: now() }
    await db.diagnostics.put(d)
    setDiag(d)
  }
  const saveState = async (patch: Partial<DState>, done?: Section) => {
    if (!diag) return
    const d: Diag = { ...diag, state: { ...(diag.state as DState), ...patch }, sectionsDone: done ? [...new Set([...diag.sectionsDone, done])] : diag.sectionsDone, updatedAt: now() }
    setDiag(d)
    await db.diagnostics.put(d)
    if (done) setSection(null)
  }

  /** Redo one section: clear its answers, mark it not done, reopen the diagnostic and start the section. */
  const redo = async (sec: Section) => {
    if (!diag) return
    const st0 = { ...(diag.state as DState) }
    const p = await db.profiles.get(lang)
    if (sec === 'placement') st0.placement = startPlacement(lang, p?.overall ?? p?.selfLevel ?? 'A2')
    if (sec === 'yesno') delete st0.yes
    if (sec === 'dictation') delete st0.dict
    if (sec === 'writing') delete st0.writing
    if (sec === 'speaking') delete st0.speaking
    st0.skipped = (st0.skipped ?? []).filter((x) => x !== sec)
    const d: Diag = { ...diag, state: st0, finished: false, sectionsDone: diag.sectionsDone.filter((x) => x !== sec), updatedAt: now() }
    setDiag(d)
    await db.diagnostics.put(d)
    setSection(sec)
  }

  if (!diag) return (
    <>
      <Header title={`Диагностика: ${LANG_META[lang].name}`} back />
      <Page className="space-y-4">
        <Card className="space-y-3">
          <p>Адаптивный тест: сложность подстраивается под ответы. Навыки оцениваются отдельно; непроверенные навыки будут явно помечены.</p>
          <Seg value={mode} onChange={setMode} options={[{ v: 'quick', l: 'Быстрая (~8 мин)' }, { v: 'deep', l: 'Углублённая (~30 мин, частями)' }]} />
          <p className="text-sm text-mute">{mode === 'quick' ? 'Грамматика, лексика, чтение + словарный запас.' : 'Плюс диктанты (аудирование), письмо и устная речь. Письмо и речь оценивает AI.'}</p>
          {mode === 'deep' && !ai && <Note tone="warn">Без AI письмо и речь будут отмечены как непроверенные.</Note>}
          <Btn onClick={begin}>Начать</Btn>
        </Card>
        <Note>Это внутренняя оценка для настройки обучения, а не официальный сертификат CEFR.</Note>
      </Page>
    </>
  )

  const st = (diag.state ?? {}) as DState
  if (section === 'placement') return <PlacementRun lang={lang} state={st.placement!} onSave={(p, done) => saveState({ placement: p }, done ? 'placement' : undefined)} />
  if (section === 'yesno') return <YesNoRun lang={lang} onDone={(yes) => saveState({ yes }, 'yesno')} />
  if (section === 'dictation') return <DictationRun lang={lang} onDone={(dict) => saveState({ dict }, 'dictation')} />
  if (section === 'writing') return <SampleRun lang={lang} kind="writing" ai={ai} onDone={(w) => saveState(w ? { writing: w } : { skipped: [...(st.skipped ?? []), 'writing'] }, 'writing')} />
  if (section === 'speaking') return <SampleRun lang={lang} kind="speaking" ai={ai} onDone={(w) => saveState(w ? { speaking: w } : { skipped: [...(st.skipped ?? []), 'speaking'] }, 'speaking')} />

  const allDone = sections.every((s) => diag.sectionsDone.includes(s))
  if (diag.finished || allDone) return <ResultView key={diag.updatedAt} diag={diag} sections={sections} onFinish={() => nav('/program')} onRedo={redo} />

  return (
    <>
      <Header title={`Диагностика: ${LANG_META[lang].name}`} sub={diag.mode === 'deep' ? 'углублённая — можно проходить частями' : 'быстрая'} back />
      <Page className="space-y-3">
        {sections.map((s) => (
          <Card key={s} onClick={diag.sectionsDone.includes(s) ? undefined : () => setSection(s)}>
            <div className="flex items-center gap-2"><span className="flex-1">{SECTION_LABEL[s]}</span>{diag.sectionsDone.includes(s)
              ? <>{((diag.state as DState)?.skipped ?? []).includes(s) ? <Pill tone="bad">пропущено · 0</Pill> : <Pill tone="good">готово</Pill>}<button onClick={(e) => { e.stopPropagation(); redo(s) }} className="rounded-lg border border-line px-2.5 py-1 text-sm text-accent">Пройти заново</button></>
              : <span className="text-accent">Начать ›</span>}</div>
          </Card>
        ))}
        <Btn variant="ghost" onClick={async () => { await db.diagnostics.put({ ...diag, deleted: true, finished: true, updatedAt: now() }); setDiag(null) }}>Начать заново</Btn>
      </Page>
    </>
  )
}

function PlacementRun({ lang, state, onSave }: { lang: Lang; state: PlacementState; onSave: (s: PlacementState, done: boolean) => void }) {
  const [s, setS] = useState(state)
  const item = nextItem(s)
  useEffect(() => { if (!item || s.done) onSave(s, true) }, [item, s.done]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!item) return <Spinner />
  return (
    <>
      <Header title="Адаптивный тест" sub={`вопрос ${s.asked.length + 1} · уровень вопроса ${cefrLabel(CEFR[s.level])}`} right={<button className="text-sm text-accent" onClick={() => onSave(s, false)}>Пауза</button>} />
      <Page>
        <Card><Exercise key={item.id} ex={item.ex} lang={lang} examMode onDone={async (r) => {
          await recordAttempt({ lang, exType: 'placement', skill: item.skill, score: r.score, hint: false, ms: r.ms, at: Date.now(), verified: 'auto' })
          const n = answer(s, item, r.score >= 1)
          setS(n)
          if (!n.done) onSave(n, false)
        }} /></Card>
        <p className="mt-3 text-xs text-mute">Не знаешь — выбери наугад или любой вариант: тест учитывает это. Подсказок нет.</p>
      </Page>
    </>
  )
}

function YesNoRun({ lang, onDone }: { lang: Lang; onDone: (yes: string[]) => void }) {
  const t = YESNO[lang]!
  const items = useMemo(() => [...t.bands.flatMap((b) => b.words), ...t.pseudo].sort(() => Math.random() - 0.5), [t])
  const [i, setI] = useState(0)
  const [yes, setYes] = useState<string[]>([])
  useEffect(() => { if (i >= items.length) onDone(yes) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  if (i >= items.length) return <Spinner />
  const pick = (y: boolean) => { if (y) setYes([...yes, items[i]]); setI(i + 1) }
  return (
    <>
      <Header title="Словарный запас" sub={`${i + 1} из ${items.length}`} />
      <Page className="space-y-4">
        <Note>Знаешь ли ты значение слова? Среди слов есть несуществующие — честное «нет» важнее: ответы «да» на выдуманные слова снижают оценку.</Note>
        <Card className="py-10 text-center"><p className="text-3xl font-semibold">{items[i]}</p></Card>
        <div className="grid grid-cols-2 gap-2"><Btn variant="ghost" onClick={() => pick(false)}>Не знаю</Btn><Btn onClick={() => pick(true)}>Знаю</Btn></div>
      </Page>
    </>
  )
}

function DictationRun({ lang, onDone }: { lang: Lang; onDone: (r: { level: Cefr; score: number }[]) => void }) {
  const items = DICTATIONS[lang]
  const [i, setI] = useState(0)
  const [res, setRes] = useState<{ level: Cefr; score: number }[]>([])
  const [text, setText] = useState('')
  useEffect(() => { if (i < items.length) speak(items[i].text, lang).catch(() => {}) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (i >= items.length) onDone(res) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  if (i >= items.length) return <Spinner />
  return (
    <>
      <Header title="Диктант" sub={`${i + 1} из ${items.length}`} />
      <Page className="space-y-3">
        <div className="flex gap-2"><Btn variant="soft" onClick={() => speak(items[i].text, lang)}>▶︎ Ещё раз</Btn><Btn variant="ghost" onClick={() => speak(items[i].text, lang, 0.75)}>▶︎ Медленнее</Btn></div>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} dir={LANG_META[lang].dir} className="w-full rounded-xl border border-line bg-card p-3" placeholder="Запиши, что услышала" />
        <Btn onClick={async () => {
          const s = dictationScore(text, items[i].text, lang).score
          await recordAttempt({ lang, lessonId: 'diagnostic', exType: 'dictation', skill: 'listening', score: s, hint: false, ms: 0, at: Date.now(), verified: 'auto' })
          setRes([...res, { level: items[i].level, score: s }]); setText(''); setI(i + 1)
        }}>Дальше</Btn>
        <p className="text-xs text-mute">Озвучка — синтезированным голосом устройства; понимание живой речи носителей оценивается отдельно в аудировании и не проверяется этим диктантом.</p>
      </Page>
    </>
  )
}

function SampleRun({ lang, kind, ai, onDone }: { lang: Lang; kind: 'writing' | 'speaking'; ai: boolean; onDone: (r: DState['writing'] | undefined) => void }) {
  const task = kind === 'writing' ? 'Напиши 80–150 слов: расскажи о себе, своей работе и о том, почему ты учишь этот язык. Пиши как можешь — без словаря.' : 'Говори 60–90 секунд: о себе, работе и планах на ближайший год.'
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState<null | { stop: () => Promise<{ mime: string; data: string }> }>(null)
  const [err, setErr] = useState('')
  if (!ai) return (
    <>
      <Header title={kind === 'writing' ? 'Письмо' : 'Устная речь'} />
      <Page className="space-y-3"><Note tone="warn">AI не подключён — этот этап нельзя пройти сейчас. Если пропустить, он засчитается как 0 (Pre-A1) и снизит общий уровень.</Note><Btn onClick={() => onDone(undefined)}>Понятно</Btn></Page>
    </>
  )
  const evalText = async (sample: string, extra?: { pron?: string[]; limits?: string }) => {
    const r = await levelFromSample(lang, kind, task, sample)
    onDone({ ...r, level: (CEFR.includes(r.level as Cefr) ? r.level : 'A1') as Cefr, ...extra })
  }
  return (
    <>
      <Header title={kind === 'writing' ? 'Письмо' : 'Устная речь'} />
      <Page className="space-y-3">
        <p>{task}</p>
        {kind === 'writing' ? (
          <>
            <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} dir={LANG_META[lang].dir} className="w-full rounded-xl border border-line bg-card p-3" />
            <Btn disabled={busy || text.trim().split(/\s+/).length < 10} onClick={async () => { setBusy(true); try { await evalText(text) } catch (e) { setErr((e as Error).message) } setBusy(false) }}>{busy ? 'Оцениваю…' : 'Отправить'}</Btn>
          </>
        ) : !recorderSupported() ? <Note tone="warn">Запись звука недоступна в этом браузере.</Note> : rec ? (
          <Btn variant="danger" onClick={async () => {
            setBusy(true)
            try { const a = await rec.stop(); setRec(null); const s = await analyzeSpeech(lang, a, task); await evalText(s.transcript, { pron: s.pronunciation, limits: s.limits }) } catch (e) { setErr((e as Error).message) }
            setBusy(false)
          }}>■ Закончить</Btn>
        ) : <Btn disabled={busy} onClick={async () => { try { setRec(await record()) } catch (e) { setErr((e as Error).message || 'Нет доступа к микрофону') } }}>{busy ? 'Анализирую…' : '● Записать'}</Btn>}
        {err && <Note tone="bad">{err}</Note>}
        <Btn variant="ghost" onClick={() => onDone(undefined)}>Пропустить (засчитается как 0)</Btn>
      </Page>
    </>
  )
}

function ResultView({ diag, sections, onFinish, onRedo }: { diag: Diag; sections: Section[]; onFinish: () => void; onRedo: (s: Section) => void }) {
  const st = (diag.state ?? {}) as DState
  const [saved, setSaved] = useState(diag.finished)
  const computed = useMemo(() => computeDiagnosis(diag.lang, st, diag.sectionsDone), [diag]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (saved) return
    ;(async () => {
      await db.diagnostics.put({ ...diag, finished: true, overall: computed.overall, confidence: computed.confidence, skills: computed.skills, untested: computed.untested, strengths: computed.strengths, weaknesses: computed.weaknesses, updatedAt: now() })
      const p = await db.profiles.get(diag.lang)
      const skills = { ...(p?.skills ?? {}) }
      for (const [k, v] of Object.entries(computed.skills)) skills[k as Skill] = { level: v!.level, confidence: v!.confidence, tested: v!.n > 0, at: now() }
      await updateProfile(diag.lang, { overall: computed.overall, levelSource: 'diagnostic', skills })
      setSaved(true)
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const recTopics = CURRICULA[diag.lang].topics.filter((t) => cefrIndex(t.level) === cefrIndex(computed.overall)).slice(0, 5)
  return (
    <>
      <Header title="Результаты диагностики" sub={LANG_META[diag.lang].name} />
      <Page className="space-y-4">
        <Card>
          <p className="text-sm text-mute">Предварительный уровень</p>
          <p className="text-4xl font-semibold">{cefrLabel(computed.overall)}</p>
          <p className="mb-1 text-xs text-mute">Среднее по этапам: {computed.sectionScores.map((x) => `${({ placement: 'адаптивный тест', yesno: 'словарь', dictation: 'диктант', writing: 'письмо', speaking: 'речь' } as const)[x.section]} ${x.skipped ? '0' : cefrLabel(x.level)}`).join(' · ')}</p>
          <p className="text-sm">Уверенность оценки: {Math.round(computed.confidence * 100)}% {computed.confidence < 0.5 && '— низкая: пройди углублённую диагностику или позанимайся пару недель, оценка уточнится по практике.'}</p>
        </Card>
        <Card className="space-y-2">
          <p className="font-medium">По навыкам</p>
          {(Object.entries(computed.skills) as [Skill, { level: Cefr; confidence: number; n: number }][]).map(([k, v]) => (
            <div key={k} className="flex items-center gap-2 text-sm"><span className="w-44 shrink-0">{SKILL_LABEL[k]}</span><Bar value={(cefrIndex(v.level) + 1) / 7} className="flex-1" /><span className="w-12 text-right font-medium">{cefrLabel(v.level)}</span></div>
          ))}
          {!!computed.untested.length && <p className="pt-1 text-xs text-mute">Не проверено: {computed.untested.map((s) => SKILL_LABEL[s]).join(', ')}.</p>}
          {!!computed.skipped.length && <p className="text-xs text-bad">Пропущено и засчитано как 0 (Pre-A1): {computed.skipped.map((s) => SECTION_LABEL[s]).join(', ')}. Это снижает общий уровень — пройди их кнопкой «Пройти заново» в блоке «Этапы» ниже.</p>}
          {computed.vocabUnreliable && <p className="text-xs text-warn">В тесте словаря много «да» на выдуманные слова — оценка словаря ненадёжна.</p>}
        </Card>
        {!!computed.strengths.length && <Card><p className="font-medium">Сильные стороны</p><ul className="list-disc pl-5 text-sm">{computed.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></Card>}
        {!!computed.weaknesses.length && <Card><p className="font-medium">Слабые стороны и пробелы</p><ul className="list-disc pl-5 text-sm">{computed.weaknesses.map((s, i) => <li key={i}>{s}</li>)}</ul></Card>}
        {st.speaking?.limits && <Note>Ограничения оценки речи: {st.speaking.limits}</Note>}
        <Card><p className="font-medium">Рекомендованные темы</p>{recTopics.map((t) => <p key={t.id} className="text-sm">• {t.title}</p>)}<p className="mt-2 text-xs text-mute">Темы ниже уровня не нужно проходить заново — для каждой есть короткий контрольный тест. Следующая контрольная точка: повторная диагностика через 4–6 недель.</p></Card>
        <Note>Внутренняя оценка для настройки обучения. Не является официальной сертификацией (Cambridge, Goethe, DELE, Certyfikat, ALPT и т.п.).</Note>
        <Card className="space-y-2">
          <p className="font-medium">Этапы</p>
          {sections.map((sec) => {
            const sc = computed.sectionScores.find((x) => x.section === sec)
            return (
              <div key={sec} className="flex items-center gap-2 text-sm">
                <span className="flex-1">{SECTION_LABEL[sec]}</span>
                <span className={sc?.skipped ? 'text-bad' : 'text-mute'}>{sc ? (sc.skipped ? 'пропущено · 0' : cefrLabel(sc.level)) : sec === 'yesno' && computed.vocabUnreliable ? 'ненадёжно' : '—'}</span>
                <button onClick={() => onRedo(sec)} className="rounded-lg border border-line px-2.5 py-1 text-accent">Пройти заново</button>
              </div>
            )
          })}
          <p className="text-xs text-mute">Пересдача этапа заменяет только его результат — остальные этапы сохраняются, уровень пересчитается.</p>
        </Card>
        <Btn className="w-full" onClick={onFinish}>К персональной программе</Btn>
        {sections.length < 5 && diag.mode === 'quick' && <p className="text-center text-xs text-mute">Хочешь точнее? Пройди углублённую диагностику в разделе «Тестирование».</p>}
      </Page>
    </>
  )
}
