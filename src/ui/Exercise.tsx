import { useEffect, useMemo, useRef, useState } from 'react'
import type { Exercise as Ex, Lang } from '../core/types'
import { LANG_META } from '../content/languages'
import { dictationScore, gradeText, type Grade } from '../learning/grading'
import { logError } from '../learning/progress'
import { aiAvailable } from '../ai/client'
import { analyzeSpeech, judgeAnswer, reviewWriting, transcribe, type SpeechAnalysis, type WritingReview } from '../ai/prompts'
import { browserSttSupported, listenBrowser, record, recorderSupported, speak } from '../voice/voice'
import { Btn, Note, Spinner } from './kit'
import { WordText } from './words'

export interface ExResult { score: number; given: string; hint: boolean; ms: number; verified: 'auto' | 'ai' | 'self' }

const shuffle = <T,>(a: T[]) => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1])
const TYPE_TITLE: Record<Ex['t'], string> = {
  mcq: 'Выбери ответ', gap: 'Заполни пропуск', order: 'Составь предложение', match: 'Сопоставь', translate: 'Переведи',
  fix: 'Исправь ошибку', transform: 'Преобразуй', dictation: 'Диктант', listen: 'Аудирование', speak: 'Скажи вслух', write: 'Напиши',
}

export function CharBar({ lang, onChar }: { lang: Lang; onChar: (c: string) => void }) {
  const chars = LANG_META[lang].chars
  if (!chars.length) return null
  return <div className="mt-2 flex flex-wrap gap-1">{chars.map((c) => <button key={c} type="button" onClick={() => onChar(c)} className="min-w-8 rounded-lg border border-line bg-card px-2 py-1 text-base">{c}</button>)}</div>
}

export function Exercise({ ex, lang, topicId, onDone, examMode = false }: { ex: Ex; lang: Lang; topicId?: string; onDone: (r: ExResult) => void; examMode?: boolean }) {
  const t0 = useRef(Date.now())
  const [given, setGiven] = useState('')
  const [hint, setHint] = useState(false)
  const [grade, setGrade] = useState<(Grade & { verified: ExResult['verified']; why?: string }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [aiOk, setAiOk] = useState(false)
  const rtl = LANG_META[lang].dir === 'rtl'
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { aiAvailable().then(setAiOk) }, [])
  useEffect(() => { t0.current = Date.now(); setGiven(''); setHint(false); setGrade(null) }, [ex.id])
  useEffect(() => { if ((ex.t === 'listen' || ex.t === 'dictation') && !grade) speak(ex.text, lang).catch(() => {}) }, [ex.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async (g: Grade & { verified: ExResult['verified']; why?: string }, answer: string) => {
    setGrade(g)
    if (g.score < 1 && 'a' in ex && ex.t !== 'mcq' && ex.t !== 'listen') {
      const correct = Array.isArray(ex.a) ? String(ex.a[0]) : ''
      await logError({ lang, topicId, type: ex.err ?? 'grammar', prompt: promptText(ex), given: answer, correct: g.best ?? correct, explanation: g.why ?? ex.why ?? '' })
    }
    if (g.score < 1 && (ex.t === 'mcq' || ex.t === 'listen')) {
      await logError({ lang, topicId, type: ex.err ?? (ex.t === 'listen' ? 'context' : 'grammar'), prompt: promptText(ex), given: answer, correct: ex.opts[ex.a], explanation: ex.why ?? '' })
    }
  }

  const checkText = async (accepted: string[]) => {
    const g = gradeText(given, accepted, lang)
    await finish({ ...g, verified: 'auto', why: ex.why }, given)
  }

  const askAi = async () => {
    if (!('a' in ex) || !Array.isArray(ex.a)) return
    setBusy(true)
    try {
      const j = await judgeAnswer(lang, promptText(ex), given, ex.a as string[])
      setGrade({ score: j.score, verdict: j.verdict, verified: 'ai', note: j.better ? `Естественнее: «${j.better}»${j.styleOnly ? ' (это стилистика, не ошибка)' : ''}` : undefined, why: j.explanation, best: grade?.best })
    } catch (e) { setGrade((g) => g && { ...g, note: (e as Error).message }) }
    setBusy(false)
  }

  const next = () => grade && onDone({ score: grade.score, given, hint, ms: Date.now() - t0.current, verified: grade.verified })
  const insert = (c: string) => { setGiven((g) => g + c); inputRef.current?.focus() }

  const textInput = (accepted: string[], placeholder = 'Ответ') => (
    <form onSubmit={(e) => { e.preventDefault(); if (!grade && given.trim()) checkText(accepted) }}>
      <input ref={inputRef} autoCapitalize="off" autoCorrect="off" spellCheck={false} dir={rtl ? 'rtl' : undefined} disabled={!!grade}
        value={given} onChange={(e) => setGiven(e.target.value)} placeholder={placeholder}
        className={`w-full rounded-xl border border-line bg-card px-3 py-3 ${rtl ? 'ar' : ''}`} />
      {!grade && <CharBar lang={lang} onChar={insert} />}
      {!grade && <div className="mt-3 flex gap-2">
        <Btn type="submit" disabled={!given.trim()}>Проверить</Btn>
        {ex.t === 'gap' && ex.hint && !examMode && <Btn type="button" variant="ghost" onClick={() => setHint(true)}>Подсказка</Btn>}
      </div>}
      {hint && ex.t === 'gap' && <p className="mt-2 text-sm text-mute">Подсказка: {ex.hint}</p>}
    </form>
  )

  let body: React.ReactNode = null
  switch (ex.t) {
    case 'mcq':
    case 'listen':
      body = (
        <div className="space-y-3">
          {ex.t === 'listen' && <Btn variant="soft" onClick={() => speak(ex.text, lang)}>▶︎ Прослушать ещё раз</Btn>}
          {ex.t === 'listen' && grade && <p className="text-sm"><WordText text={ex.text} lang={lang} /></p>}
          <div className="grid gap-2">
            {ex.opts.map((o, i) => {
              const chosen = given === String(i)
              const state = grade ? (i === ex.a ? 'border-good bg-good/10' : chosen ? 'border-bad bg-bad/10' : 'opacity-60') : ''
              return <button key={i} disabled={!!grade} dir={/[؀-ۿ]/.test(o) ? 'rtl' : undefined}
                onClick={() => { setGiven(String(i)); finish({ score: i === ex.a ? 1 : 0, verdict: i === ex.a ? 'correct' : 'wrong', verified: 'auto', why: ex.why }, o) }}
                className={`rounded-xl border border-line bg-card px-4 py-3 text-left ${/[؀-ۿ]/.test(o) ? 'ar text-right' : ''} ${state}`}>{o}</button>
            })}
          </div>
        </div>
      )
      break
    case 'gap': body = textInput(ex.a); break
    case 'translate': body = textInput(ex.a, ex.dir === 'to' ? `Перевод на ${LANG_META[lang].name.toLowerCase()}` : 'Перевод на русский'); break
    case 'fix': body = textInput(ex.a, 'Исправленное предложение'); break
    case 'transform': body = textInput(ex.a); break
    case 'dictation':
      body = (
        <div className="space-y-2">
          <div className="flex gap-2"><Btn variant="soft" onClick={() => speak(ex.text, lang)}>▶︎ Ещё раз</Btn><Btn variant="ghost" onClick={() => speak(ex.text, lang, 0.7)}>▶︎ Медленно</Btn></div>
          <form onSubmit={(e) => { e.preventDefault(); if (grade || !given.trim()) return; const d = dictationScore(given, ex.text, lang); finish({ score: d.score >= 0.98 ? 1 : d.score, verdict: d.score >= 0.98 ? 'correct' : d.score >= 0.6 ? 'partial' : 'wrong', verified: 'auto', best: ex.text, note: d.missed.length ? `Пропущено/с ошибкой: ${d.missed.join(', ')}` : undefined }, given) }}>
            <input ref={inputRef} autoCapitalize="off" autoCorrect="off" spellCheck={false} dir={rtl ? 'rtl' : undefined} disabled={!!grade} value={given} onChange={(e) => setGiven(e.target.value)} placeholder="Запиши, что услышала" className={`w-full rounded-xl border border-line bg-card px-3 py-3 ${rtl ? 'ar' : ''}`} />
            {!grade && <CharBar lang={lang} onChar={insert} />}
            {!grade && <Btn className="mt-3" type="submit" disabled={!given.trim()}>Проверить</Btn>}
          </form>
        </div>
      )
      break
    case 'order': body = <OrderEx key={ex.id} words={ex.words} lang={lang} disabled={!!grade} onCheck={(seq) => { setGiven(seq.join(' ')); const g = gradeText(seq.join(' '), ex.a, lang); finish({ ...g, verified: 'auto', why: ex.why ?? (ex.tr ? `Перевод: ${ex.tr}` : undefined), best: ex.a[0] }, seq.join(' ')) }} />; break
    case 'match': body = <MatchEx key={ex.id} pairs={ex.pairs} lang={lang} onDone={(score) => finish({ score, verdict: score >= 1 ? 'correct' : score >= 0.6 ? 'partial' : 'wrong', verified: 'auto' }, `${Math.round(score * 100)}%`)} />; break
    case 'speak': body = <SpeakEx key={ex.id} lang={lang} prompt={ex.prompt} target={ex.target} aiOk={aiOk} onGraded={(score, transcript, verified, note) => { setGiven(transcript); finish({ score, verdict: score >= 1 ? 'correct' : score > 0.4 ? 'partial' : 'wrong', verified, note }, transcript) }} done={!!grade} />; break
    case 'write': body = <WriteEx key={ex.id} lang={lang} prompt={ex.prompt} minWords={ex.minWords} aiOk={aiOk} onGraded={(score, text, verified, note) => { setGiven(text); setGrade({ score, verdict: score >= 0.8 ? 'correct' : 'partial', verified, note }) }} done={!!grade} />; break
  }

  const canAskAi = grade && grade.score < 1 && grade.verified === 'auto' && ['gap', 'translate', 'fix', 'transform'].includes(ex.t)
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-mute">{TYPE_TITLE[ex.t]}</p>
        <QuestionText ex={ex} lang={lang} />
      </div>
      {body}
      {grade && (
        <div className="space-y-2">
          <Note tone={grade.verdict === 'correct' ? 'good' : grade.verdict === 'partial' ? 'warn' : 'bad'}>
            <b>{grade.verdict === 'correct' ? 'Верно' : grade.verdict === 'partial' ? 'Частично верно' : 'Неверно'}</b>
            {grade.verified === 'ai' && <span className="text-mute"> · проверено AI</span>}
            {grade.verified === 'self' && <span className="text-mute"> · самооценка</span>}
            {grade.best && grade.verdict !== 'correct' && <p className="mt-1">Правильно: <span dir={rtl ? 'rtl' : undefined}>{grade.best}</span></p>}
            {grade.note && <p className="mt-1">{grade.note}</p>}
            {(grade.why ?? ex.why) && <p className="mt-1 text-mute">{grade.why ?? ex.why}</p>}
          </Note>
          {canAskAi && (aiOk
            ? <Btn variant="ghost" disabled={busy} onClick={askAi}>{busy ? 'Проверяю…' : 'Мой вариант может быть верным — проверить AI'}</Btn>
            : <Btn variant="ghost" onClick={() => setGrade({ ...grade, score: 1, verdict: 'correct', verified: 'self', note: 'Засчитано по самооценке — не как автоматическая проверка.' })}>Мой ответ верен по смыслу (самооценка)</Btn>)}
          <Btn onClick={next} className="w-full">Дальше</Btn>
        </div>
      )}
    </div>
  )
}

function promptText(ex: Ex): string {
  switch (ex.t) {
    case 'mcq': case 'gap': case 'fix': return ex.q
    case 'transform': return `${ex.instr}: ${ex.q}`
    case 'translate': return `Переведи: ${ex.src}`
    case 'listen': return `${ex.q} (${ex.text})`
    case 'dictation': return `Диктант: ${ex.text}`
    case 'order': return `Составь: ${ex.words.join(' / ')}`
    case 'speak': case 'write': return ex.prompt
    case 'match': return 'Сопоставление'
  }
}

function QuestionText({ ex, lang }: { ex: Ex; lang: Lang }) {
  const cls = 'mt-1 text-lg leading-snug'
  switch (ex.t) {
    case 'mcq': case 'gap': case 'fix': return <p className={cls}><WordText text={ex.q} lang={lang} /></p>
    case 'transform': return <div className={cls}><p className="text-sm text-mute">{ex.instr}</p><WordText text={ex.q} lang={lang} /></div>
    case 'translate': return <p className={cls}>{ex.dir === 'to' ? ex.src : <WordText text={ex.src} lang={lang} />}</p>
    case 'listen': return <p className={cls}>{ex.q}</p>
    case 'dictation': return <p className={cls}>Прослушай и запиши</p>
    case 'order': return <p className={cls}>{ex.tr ?? 'Расставь слова по порядку'}</p>
    case 'speak': case 'write': return <p className={cls}>{ex.prompt}</p>
    case 'match': return <p className={cls}>Нажимай пары слева и справа</p>
  }
}

function OrderEx({ words, lang, disabled, onCheck }: { words: string[]; lang: Lang; disabled: boolean; onCheck: (seq: string[]) => void }) {
  const pool = useMemo(() => shuffle(words.map((w, i) => ({ w, i }))), [words])
  const [seq, setSeq] = useState<{ w: string; i: number }[]>([])
  const rtl = LANG_META[lang].dir === 'rtl'
  return (
    <div className="space-y-3">
      <div dir={rtl ? 'rtl' : undefined} className="flex min-h-12 flex-wrap gap-2 rounded-xl border border-dashed border-line p-2">
        {seq.map((s) => <button key={s.i} disabled={disabled} onClick={() => setSeq(seq.filter((x) => x.i !== s.i))} className="rounded-lg bg-accent-soft px-3 py-1.5">{s.w}</button>)}
      </div>
      <div dir={rtl ? 'rtl' : undefined} className="flex flex-wrap gap-2">
        {pool.filter((p) => !seq.some((s) => s.i === p.i)).map((p) => <button key={p.i} disabled={disabled} onClick={() => setSeq([...seq, p])} className="rounded-lg border border-line bg-card px-3 py-1.5">{p.w}</button>)}
      </div>
      {!disabled && <Btn disabled={seq.length !== words.length} onClick={() => onCheck(seq.map((s) => s.w))}>Проверить</Btn>}
    </div>
  )
}

function MatchEx({ pairs, lang, onDone }: { pairs: [string, string][]; lang: Lang; onDone: (score: number) => void }) {
  const right = useMemo(() => shuffle(pairs.map((p, i) => ({ t: p[1], i }))), [pairs])
  const [sel, setSel] = useState<number | null>(null)
  const [matched, setMatched] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [flash, setFlash] = useState<number | null>(null)
  const pick = (ri: number) => {
    if (sel === null) return
    if (ri === sel) {
      const m = [...matched, ri]
      setMatched(m); setSel(null)
      if (m.length === pairs.length) onDone(Math.max(0, 1 - mistakes / pairs.length))
    } else { setMistakes(mistakes + 1); setFlash(ri); setTimeout(() => setFlash(null), 400) }
  }
  const ar = (s: string) => (/[؀-ۿ]/.test(s) ? 'ar' : '')
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="grid gap-2">{pairs.map((p, i) => <button key={i} disabled={matched.includes(i)} onClick={() => setSel(i)} className={`rounded-xl border px-3 py-2.5 text-left ${ar(p[0])} ${matched.includes(i) ? 'border-good/40 opacity-40' : sel === i ? 'border-accent bg-accent-soft' : 'border-line bg-card'}`}>{p[0]}</button>)}</div>
      <div className="grid gap-2">{right.map((r) => <button key={r.i} disabled={matched.includes(r.i)} onClick={() => pick(r.i)} className={`rounded-xl border px-3 py-2.5 text-left text-sm ${ar(r.t)} ${matched.includes(r.i) ? 'border-good/40 opacity-40' : flash === r.i ? 'border-bad bg-bad/10' : 'border-line bg-card'}`}>{r.t}</button>)}</div>
      {lang && null}
    </div>
  )
}

export function SpeakEx({ lang, prompt, target, aiOk, onGraded, done }: { lang: Lang; prompt: string; target?: string; aiOk: boolean; onGraded: (score: number, transcript: string, v: ExResult['verified'], note?: string) => void; done: boolean }) {
  const [rec, setRec] = useState<null | { stop: () => Promise<{ mime: string; data: string; url: string }> }>(null)
  const [live, setLive] = useState<null | { stop: () => void; done: Promise<string> }>(null)
  const [partial, setPartial] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const targetText = target && !/[А-Яа-я]/.test(target) ? target : undefined

  const startRec = async () => {
    setErr('')
    try {
      if (aiOk && recorderSupported()) setRec(await record())
      else if (browserSttSupported()) setLive(listenBrowser(lang, setPartial))
      else setErr('Микрофон или распознавание речи недоступны в этом браузере.')
    } catch (e) { setErr((e as Error).message || 'Нет доступа к микрофону.') }
  }
  const stopRec = async () => {
    if (rec) {
      const a = await rec.stop(); setRec(null); setAudioUrl(a.url); setBusy(true)
      try {
        const r = await analyzeSpeech(lang, a, prompt, targetText)
        setAnalysis(r); setPartial(r.transcript)
        const score = targetText ? gradeText(r.transcript, [targetText], lang).score : r.errors.filter((e) => e.kind === 'error').length === 0 ? 1 : 0.6
        onGraded(score, r.transcript, 'ai', r.limits)
      } catch (e) {
        try { const t = await transcribe(lang, a); setPartial(t); onGraded(targetText ? gradeText(t, [targetText], lang).score : 0.6, t, 'ai') } catch { setErr((e as Error).message) }
      }
      setBusy(false)
    } else if (live) {
      live.stop(); const t = await live.done; setLive(null); setPartial(t)
      if (targetText) onGraded(gradeText(t, [targetText], lang).score, t, 'auto', 'Проверено по распознанному тексту браузера — это не оценка произношения.')
    }
  }
  return (
    <div className="space-y-3">
      {targetText && <div className="flex items-center gap-2"><Btn variant="soft" onClick={() => speak(targetText, lang)}>▶︎ Образец</Btn><span dir={LANG_META[lang].dir} className={LANG_META[lang].dir === 'rtl' ? 'ar' : ''}>{targetText}</span></div>}
      {!done && (rec || live
        ? <Btn variant="danger" onClick={stopRec}>■ Остановить</Btn>
        : <Btn onClick={startRec} disabled={busy}>● Записать ответ</Btn>)}
      {busy && <Spinner label="Анализирую речь…" />}
      {partial && <p className="rounded-xl bg-card p-3 text-sm"><span className="text-mute">Распознано: </span>{partial}</p>}
      {audioUrl && <audio controls src={audioUrl} className="w-full" />}
      {analysis && <SpeechReport a={analysis} />}
      {err && <Note tone="bad">{err}</Note>}
      {!done && !rec && !live && !busy && (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="w-full text-mute">Нет микрофона или AI? Скажи вслух и оцени себя:</span>
          <Btn variant="ghost" onClick={() => onGraded(1, '(устно, самооценка)', 'self')}>Получилось</Btn>
          <Btn variant="ghost" onClick={() => onGraded(0.5, '(устно, самооценка)', 'self')}>С трудом</Btn>
        </div>
      )}
    </div>
  )
}

export function SpeechReport({ a }: { a: SpeechAnalysis }) {
  return (
    <div className="space-y-1 rounded-xl bg-card p-3 text-sm">
      {a.errors.map((e, i) => <p key={i}>{e.kind === 'error' ? '✗' : '≈'} <del>{e.frag}</del> → <b>{e.fix}</b> <span className="text-mute">— {e.why}</span></p>)}
      {a.pronunciation.map((p, i) => <p key={i}>🗣 {p}</p>)}
      {a.fluency && <p>Беглость: {a.fluency}</p>}
      {!!a.fillers.length && <p>Слова-паразиты: {a.fillers.join(', ')}</p>}
      {a.limits && <p className="text-xs text-mute">Ограничения оценки: {a.limits}</p>}
    </div>
  )
}

export function WriteEx({ lang, prompt, minWords, aiOk, onGraded, done }: { lang: Lang; prompt: string; minWords: number; aiOk: boolean; onGraded: (score: number, text: string, v: ExResult['verified'], note?: string) => void; done: boolean }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState<WritingReview | null>(null)
  const [err, setErr] = useState('')
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const rtl = LANG_META[lang].dir === 'rtl'
  const submit = async () => {
    if (!aiOk) { onGraded(0.7, text, 'self', 'Без AI текст не проверен автоматически — сравни с шпаргалкой и отметь ошибки сама.'); return }
    setBusy(true); setErr('')
    try {
      const r = await reviewWriting(lang, prompt, text)
      setReview(r)
      for (const n of r.notes) if (n.type !== 'style') await logError({ lang, type: n.type, prompt, given: n.frag, correct: n.fix, explanation: n.why })
      onGraded(r.score ?? 0.8, text, 'ai')
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  return (
    <div className="space-y-2">
      <textarea dir={rtl ? 'rtl' : undefined} disabled={done} value={text} onChange={(e) => setText(e.target.value)} rows={6} className={`w-full rounded-xl border border-line bg-card p-3 ${rtl ? 'ar' : ''}`} placeholder="Твой текст…" />
      {!done && <CharBar lang={lang} onChar={(c) => setText(text + c)} />}
      <p className="text-xs text-mute">{words} / {minWords}+ слов</p>
      {!done && <Btn disabled={words < Math.min(minWords, 5) || busy} onClick={submit}>{busy ? 'Проверяю…' : aiOk ? 'Проверить' : 'Готово (без AI)'}</Btn>}
      {err && <Note tone="bad">{err}</Note>}
      {review && <WritingReviewView r={review} original={text} lang={lang} />}
    </div>
  )
}

export function WritingReviewView({ r, original, lang }: { r: WritingReview; original: string; lang: Lang }) {
  const dir = LANG_META[lang].dir
  const Block = ({ t, v }: { t: string; v: string }) => <div><p className="text-xs font-semibold uppercase text-mute">{t}</p><p dir={dir} className="whitespace-pre-wrap rounded-xl bg-card p-3 text-sm">{v}</p></div>
  return (
    <div className="space-y-3">
      <Block t="Мой текст" v={original} />
      <Block t="Исправлено (только ошибки)" v={r.corrected} />
      {!!r.notes.length && <div className="space-y-1 text-sm">{r.notes.map((n, i) => <p key={i}>{n.type === 'style' ? '≈' : '✗'} <del>{n.frag}</del> → <b>{n.fix}</b> <span className="text-mute">— {n.why}</span></p>)}</div>}
      <Block t="Как написал бы носитель" v={r.natural} />
      <Block t="Формально" v={r.formal} />
      <Block t="Разговорно" v={r.casual} />
      {!!r.words.length && <p className="text-sm">Новые слова: {r.words.join(', ')}</p>}
      {!!r.advice.length && <ul className="list-disc pl-5 text-sm">{r.advice.map((a, i) => <li key={i}>{a}</li>)}</ul>}
    </div>
  )
}
