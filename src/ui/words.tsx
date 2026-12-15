import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, now, type Word } from '../core/db'
import type { Lang, WordEntry } from '../core/types'
import { cefrLabel } from '../core/types'
import { LANG_META } from '../content/languages'
import { wordCard } from '../ai/prompts'
import { aiAvailable } from '../ai/client'
import { addCardsForWord } from '../learning/srs'
import { COURSES } from '../content/course'
import { speak } from '../voice/voice'
import { Btn, Note, Pill, Sheet, Spinner } from './kit'

export const wordId = (lang: Lang, lemma: string) => `${lang}|${lemma.trim().toLowerCase()}`

const AR_MARKS = /[\u064B-\u065F\u0670\u0640]/g
/**
 * Key for «the same word»: case, punctuation, Arabic vowel marks and alef forms, and articles / «to» don't make a new word.
 * Used to keep the dictionary free of duplicates.
 */
export function normKey(lang: Lang, lemma: string) {
  let s = lemma.normalize('NFC').toLowerCase().replace(/[.,!?¿¡;:«»"“”()…]/g, ' ').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()
  if (lang === 'ar') s = s.replace(AR_MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/^ال(?=\S{3,})/, '')
  const art: Partial<Record<Lang, RegExp>> = { en: /^(to|a|an|the) (?=\S)/, de: /^(der|die|das) (?=\S)/, es: /^(el|la|los|las|un|una) (?=\S)/ }
  const re = art[lang]
  if (re) s = s.replace(re, '')
  return s
}

/** A word already in the dictionary that is «the same» as this lemma (see normKey). */
export async function findDuplicate(lang: Lang, lemma: string) {
  const k = normKey(lang, lemma)
  const exact = await db.words.get(wordId(lang, lemma))
  if (exact && !exact.deleted) return exact
  return db.words.where('lang').equals(lang).filter((w) => !w.deleted && normKey(lang, w.lemma) === k).first()
}

export async function saveWord(lang: Lang, entry: WordEntry, source: Word['source'], tags: string[] = []) {
  // no duplicates: the same word is merged into the existing entry (its meaning, cards and progress stay)
  const dup = await findDuplicate(lang, entry.lemma)
  if (dup) {
    const richer = entry.senses.length > dup.entry.senses.length && entry.aiGenerated && !dup.entry.aiGenerated
    await db.words.put({ ...dup, tags: [...new Set([...dup.tags, ...tags])], entry: richer ? { ...entry, lemma: dup.entry.lemma, senses: [...dup.entry.senses, ...entry.senses.filter((s) => !dup.entry.senses.some((d) => d.id === s.id))] } : dup.entry, updatedAt: now() })
    return dup.id
  }
  const id = wordId(lang, entry.lemma)
  const prev = await db.words.get(id)
  await db.words.put({ id, lang, lemma: entry.lemma, entry, tags: [...new Set([...(prev?.tags ?? []), ...tags])], source, createdAt: prev?.createdAt ?? now(), updatedAt: now(), deleted: false })
  const senses = entry.senses.length ? entry.senses : [{ id: 's1', meaning: '—' }]
  const main = senses.filter((s) => s.frequent !== false).slice(0, 2)
  await addCardsForWord(lang, id, main.map((s) => s.id), ['recognize', 'recall', 'listen', 'context'])
  const extra = senses.filter((s) => !main.includes(s) && s.register !== 'dated').slice(0, 3)
  if (extra.length) await addCardsForWord(lang, id, extra.map((s) => s.id), ['recognize', 'context'])
  // lesson words have one meaning — complete them with the full card in the background (words from it are added then);
  // a word with a full card already: add the words from its card
  if (!entry.aiGenerated && (source === 'lesson' || (source === 'manual' && entry.senses.length <= 1))) void enrichInBackground([id])
  else if (entry.aiGenerated && !entry.fromCard) void relatedInBackground([id])
  return id
}

/** How many extra copies of words there are in a list (0 = no duplicates). */
export function countDuplicates(words: Word[]) {
  const seen = new Set<string>()
  let n = 0
  for (const w of words) { if (w.deleted) continue; const k = `${w.lang}|${normKey(w.lang, w.lemma)}`; if (seen.has(k)) n++; else seen.add(k) }
  return n
}

/** Merges duplicates already in the dictionary (kept: the word with the most review progress, else the oldest). */
export async function dedupeDictionary(lang?: Lang) {
  const all = await db.words.filter((w) => !w.deleted && (!lang || w.lang === lang)).toArray()
  const groups = new Map<string, Word[]>()
  for (const w of all) { const k = `${w.lang}|${normKey(w.lang, w.lemma)}`; groups.set(k, [...(groups.get(k) ?? []), w]) }
  let merged = 0
  for (const g of groups.values()) {
    if (g.length < 2) continue
    const reps = new Map<string, number>()
    for (const w of g) reps.set(w.id, (await db.cards.where('wordId').equals(w.id).filter((c) => !c.deleted).toArray()).reduce((a, c) => a + c.fsrs.reps, 0))
    const keep = [...g].sort((a, b) => (reps.get(b.id)! - reps.get(a.id)!) || (b.entry.senses.length - a.entry.senses.length) || (a.createdAt - b.createdAt))[0]
    const t = now()
    await db.words.put({ ...keep, tags: [...new Set(g.flatMap((w) => w.tags))], updatedAt: t })
    for (const w of g) {
      if (w.id === keep.id) continue
      await db.words.put({ ...w, deleted: true, updatedAt: t })
      const cs = await db.cards.where('wordId').equals(w.id).toArray()
      await db.cards.bulkPut(cs.map((c) => ({ ...c, deleted: true, updatedAt: t })))
      merged++
    }
  }
  return merged
}

export function dictLinks(lang: Lang, w: string) {
  const q = encodeURIComponent(w)
  const rev = { en: 'english', de: 'german', es: 'spanish', pl: 'polish', ar: 'arabic' }[lang]
  const links = [
    { label: 'Wiktionary', url: `https://en.wiktionary.org/wiki/${q}` },
    { label: 'Reverso Context', url: `https://context.reverso.net/translation/${rev}-russian/${q}` },
  ]
  if (lang === 'en') links.push({ label: 'Cambridge', url: `https://dictionary.cambridge.org/dictionary/english/${q}` })
  if (lang === 'de') links.push({ label: 'DWDS', url: `https://www.dwds.de/wb/${q}` })
  if (lang === 'es') links.push({ label: 'RAE', url: `https://dle.rae.es/${q}` })
  if (lang === 'pl') links.push({ label: 'SJP PWN', url: `https://sjp.pwn.pl/szukaj/${q}.html` })
  if (lang === 'ar') links.push({ label: 'Almaany', url: `https://www.almaany.com/ar/dict/ar-en/${q}/` })
  return links
}

/** Splits target-language text into tappable words; tap opens the word card without leaving the lesson. */
export function WordText({ text, lang, className = '', unknown = false }: { text: string; lang: Lang; className?: string; unknown?: boolean }) {
  const [sel, setSel] = useState<{ w: string; ctx: string } | null>(null)
  const rtl = LANG_META[lang].dir === 'rtl'
  const known = useLiveQuery(() => db.words.where('lang').equals(lang).primaryKeys(), [lang], [] as string[])
  const parts = text.split(/(\s+|[.,!?¿¡;:«»"()—–]+)/)
  return (
    <>
      <span dir={rtl ? 'rtl' : undefined} className={`${rtl ? 'ar' : ''} ${className}`}>
        {parts.map((p, i) => /[\p{L}\p{M}'’-]/u.test(p) && !/^\s+$/.test(p)
          ? <span key={i} onClick={(e) => { e.stopPropagation(); setSel({ w: p.replace(/^[-'’]+|[-'’]+$/g, ''), ctx: text }) }}
              className={`cursor-pointer rounded px-px hover:bg-accent-soft ${known.includes(wordId(lang, p)) ? 'underline decoration-good/50 decoration-dotted' : unknown ? 'bg-warn/15' : ''}`}>{p}</span>
          : <span key={i}>{p}</span>)}
      </span>
      {sel && <WordSheet lang={lang} word={sel.w} context={sel.ctx} onClose={() => setSel(null)} />}
    </>
  )
}

export function WordSheet({ lang, word, context, onClose }: { lang: Lang; word: string; context?: string; onClose: () => void }) {
  const saved = useLiveQuery(() => findDuplicate(lang, word), [lang, word])
  const [entry, setEntry] = useState<WordEntry | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'noai' | 'error'>('idle')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (saved) { setEntry(saved.entry); return }
    let alive = true
    ;(async () => {
      if (!(await aiAvailable())) { if (alive) setState('noai'); return }
      setState('loading')
      try { const e = await wordCard(lang, word, context); if (alive) { setEntry(e); setState('idle') } }
      catch (e) { if (alive) { setErr((e as Error).message); setState('error') } }
    })()
    return () => { alive = false }
  }, [saved, lang, word, context])

  return (
    <Sheet open onClose={onClose} title={entry?.lemma ?? word}>
      {state === 'loading' && <Spinner label="Составляю карточку слова…" />}
      {state === 'error' && <Note tone="bad">{err}</Note>}
      {state === 'noai' && !entry && <ManualWord lang={lang} word={word} onSaved={onClose} />}
      {entry && <WordEntryView lang={lang} e={entry} />}
      {entry && (
        <div className="mt-4 flex flex-wrap gap-2">
          {saved ? <Pill tone="good">В словаре · на повторении</Pill> : <Btn onClick={() => saveWord(lang, entry, 'manual')}>Сохранить в словарь</Btn>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        {dictLinks(lang, entry?.lemma ?? word).map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="text-accent underline">{l.label}</a>)}
      </div>
    </Sheet>
  )
}

export function WordEntryView({ lang, e }: { lang: Lang; e: WordEntry }) {
  const rtl = LANG_META[lang].dir === 'rtl'
  const profile = useLiveQuery(() => db.profiles.get(lang), [lang])
  const frequent = e.senses.filter((s) => s.frequent !== false)
  const rare = e.senses.filter((s) => s.frequent === false)
  return (
    <div className="space-y-3 text-[15px]">
      <div className="flex flex-wrap items-center gap-2">
        <span dir={rtl ? 'rtl' : undefined} className={`text-2xl font-semibold ${rtl ? 'ar' : ''}`}>{e.lemma}</span>
        <button onClick={() => speak(e.lemma, lang)} className="rounded-full bg-accent-soft px-2.5 py-1 text-accent" aria-label="Озвучить">▶︎</button>
        {e.ipa && <span className="text-mute">/{e.ipa.replace(/^\/|\/$/g, '')}/</span>}
        {e.translit && (profile?.translit ?? true) && <span className="text-mute italic">{e.translit}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {e.pos && <Pill>{e.pos}</Pill>}
        {e.cefr && <Pill tone="accent">{cefrLabel(e.cefr)}</Pill>}
        {e.frequency && <Pill>частотность: {e.frequency}</Pill>}
        {e.aiGenerated && <Pill tone="warn">составлено AI — проверяй по ссылкам</Pill>}
      </div>
      {e.forms && <p className="text-sm text-mute">Формы: {e.forms}{e.stress ? ` · ударение: ${e.stress}` : ''}</p>}
      <ol className="space-y-2">
        {frequent.map((s, i) => (
          <li key={s.id} className="rounded-xl bg-card p-3">
            <div className="flex gap-2"><span className="text-mute">{i + 1}.</span><div className="flex-1">
              <span className="font-medium">{s.meaning}</span>
              {s.register && <span className="ml-2 text-xs text-mute">{s.register}</span>}
              {s.examples?.map((x, j) => <p key={j} className="mt-1 text-sm"><span dir={rtl ? 'rtl' : undefined}>{x.t}</span> <span className="text-mute">— {x.tr}</span></p>)}
              {!!s.collocations?.length && <p className="mt-1 text-xs text-mute">Сочетания: {s.collocations.join(', ')}</p>}
            </div></div>
          </li>
        ))}
      </ol>
      {!!rare.length && <details className="text-sm"><summary className="cursor-pointer text-mute">Редкие и устаревшие значения ({rare.length})</summary>{rare.map((s) => <p key={s.id} className="mt-1">• {s.meaning} <span className="text-mute">{s.register}</span></p>)}</details>}
      {!!e.idioms?.length && <Section t="Устойчивые выражения">{e.idioms.map((x, i) => <p key={i}>{x.t} — <span className="text-mute">{x.tr}</span></p>)}</Section>}
      {!!e.synonyms?.length && <Section t="Синонимы и разница">{e.synonyms.map((x, i) => <p key={i}><b>{x.w}</b> — {x.diff}</p>)}</Section>}
      {!!e.antonyms?.length && <Section t="Антонимы"><p>{e.antonyms.join(', ')}</p></Section>}
      {!!e.family?.length && <Section t="Однокоренные"><p>{e.family.join(', ')}</p></Section>}
      {e.government && <Section t="Управление"><p>{e.government}</p></Section>}
      {!!e.mistakes?.length && <Section t="Типичные ошибки">{e.mistakes.map((m, i) => <p key={i}>• {m}</p>)}</Section>}
      {e.regional && <Section t="Региональные и стилистические особенности"><p>{e.regional}</p></Section>}
      {!!e.sources?.length && <p className="text-xs text-mute">Источники: {e.sources.join(', ')}</p>}
    </div>
  )
}

const Section = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">{t}</p><div className="space-y-0.5 text-sm">{children}</div></div>
)

export function ManualWord({ lang, word = '', onSaved }: { lang: Lang; word?: string; onSaved?: () => void }) {
  const [w, setW] = useState(word)
  const [tr, setTr] = useState('')
  const [ex, setEx] = useState('')
  const [tags, setTags] = useState('')
  return (
    <div className="space-y-2">
      <Note>AI не подключён — добавь слово вручную или открой словари по ссылкам ниже.</Note>
      <input className="w-full rounded-xl border border-line bg-card px-3 py-2" placeholder="Слово" value={w} onChange={(e) => setW(e.target.value)} dir={LANG_META[lang].dir} />
      <input className="w-full rounded-xl border border-line bg-card px-3 py-2" placeholder="Значение(я) через ;" value={tr} onChange={(e) => setTr(e.target.value)} />
      <input className="w-full rounded-xl border border-line bg-card px-3 py-2" placeholder="Пример (необязательно)" value={ex} onChange={(e) => setEx(e.target.value)} />
      <input className="w-full rounded-xl border border-line bg-card px-3 py-2" placeholder="Теги через запятую" value={tags} onChange={(e) => setTags(e.target.value)} />
      <Btn disabled={!w.trim() || !tr.trim()} onClick={async () => {
        const senses = tr.split(';').map((m, i) => ({ id: `s${i + 1}`, meaning: m.trim(), frequent: true, examples: i === 0 && ex ? [{ t: ex, tr: '' }] : [] })).filter((s) => s.meaning)
        await saveWord(lang, { lemma: w.trim(), senses }, 'manual', tags.split(',').map((t) => t.trim()).filter(Boolean))
        onSaved?.()
      }}>Сохранить</Btn>
    </div>
  )
}

/** Whether words from course lessons go to the dictionary and flashcards automatically. English: off by default — the learner picks words. */
export const wordsAutoKey = (lang: Lang) => `wordsAuto:${lang}`
export const wordsAutoDefault = (lang: Lang) => lang !== 'en'

/** Removes words that lessons added automatically (and their flashcards); words the learner added stay. */
export async function removeAutoLessonWords(lang: Lang) {
  const ws = await db.words.where('lang').equals(lang).filter((w) => !w.deleted && w.source === 'lesson').toArray()
  const t = now()
  for (const w of ws) {
    await db.words.put({ ...w, deleted: true, updatedAt: t })
    const cs = await db.cards.where('wordId').equals(w.id).toArray()
    await db.cards.bulkPut(cs.map((c) => ({ ...c, deleted: true, updatedAt: t })))
  }
  return ws.length
}

/**
 * Lesson words come with one meaning. This completes them with the full dictionary card (like words added by hand):
 * the lesson meaning stays first (its flashcards keep working), other meanings, forms, examples, synonyms come from the card.
 */
export async function enrichWord(id: string): Promise<boolean> {
  const w = await db.words.get(id)
  if (!w || w.deleted || w.entry.enriched || w.entry.aiGenerated || !(await aiAvailable())) return false
  const lessonSenses = w.entry.senses
  const full = await wordCard(w.lang, w.lemma)
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\s]/gu, '').trim()
  const known = lessonSenses.map((s) => norm(s.meaning))
  const extra = full.senses
    .filter((s) => !known.some((k) => k && (norm(s.meaning).includes(k) || k.includes(norm(s.meaning)))))
    .map((s, i) => ({ ...s, id: `d${i + 1}` }))
  // the lesson meaning gets the card's examples/collocations if it had none
  const first = full.senses.find((s) => known.some((k) => k && (norm(s.meaning).includes(k) || k.includes(norm(s.meaning)))))
  const senses = lessonSenses.map((s, i) => i === 0 && first ? { ...first, ...s, id: s.id, examples: s.examples?.length ? s.examples : first.examples, collocations: s.collocations ?? first.collocations } : s)
  const fresh = await db.words.get(id)
  if (!fresh || fresh.deleted) return false
  await db.words.put({
    ...fresh,
    entry: { ...full, lemma: fresh.entry.lemma, translit: fresh.entry.translit ?? full.translit, pos: fresh.entry.pos ?? full.pos, senses: [...senses, ...extra], enriched: true, aiGenerated: true },
    updatedAt: now(),
  })
  await addRelatedWords(id)
  return true
}

/** A word from a lesson that still has only its lesson meaning. */
export const needsEnrich = (w: Word) => !w.deleted && !w.entry.enriched && !w.entry.aiGenerated && !w.entry.fromCard && w.source !== 'import' && w.entry.senses.length <= 2
/** An enriched lesson word whose card words are not in the dictionary yet. */
export const needsRelated = (w: Word) => !w.deleted && (!!w.entry.enriched || !!w.entry.aiGenerated) && !w.entry.relatedAdded && !w.entry.fromCard

let enrichChain: Promise<unknown> = Promise.resolve()
/** Completes words one by one in the background (no parallel AI calls). */
export function enrichInBackground(ids: string[]) {
  for (const id of ids) enrichChain = enrichChain.then(() => enrichWord(id)).catch(() => false)
  return enrichChain
}

const courseKeys = new Map<Lang, Set<string>>()
/** Words taught in the course lessons of a language (words and «Живой язык»), as normKeys. */
export function courseWordKeys(lang: Lang) {
  let set = courseKeys.get(lang)
  if (!set) {
    set = new Set<string>()
    for (const l of COURSES[lang]) for (const v of [...l.words.flatMap((g) => g.items), ...(l.live?.items ?? [])]) {
      const base = v.w.replace(/,.*$/, '')
      for (const part of [base, ...base.split(' / ')]) set.add(normKey(lang, part))
    }
    courseKeys.set(lang, set)
  }
  return set
}

let relatedChain: Promise<unknown> = Promise.resolve()
export function relatedInBackground(ids: string[]) {
  for (const id of ids) relatedChain = relatedChain.then(() => addRelatedWords(id)).catch(() => 0)
  return relatedChain
}

/** 'قَرَّبَ (приближать)' → { w: 'قَرَّبَ', tr: 'приближать' } */
function splitGloss(x: string): { w: string; tr: string } | null {
  const m = x.match(/^\s*(.+?)\s*[(（]\s*(.+?)\s*[)）]\s*$/)
  if (m) return { w: m[1].replace(/^['"«]|['"»]$/g, '').trim(), tr: m[2].trim() }
  const d = x.split(/\s+[—–-]\s+/)
  if (d.length >= 2) return { w: d[0].trim(), tr: d.slice(1).join(' — ').trim() }
  return null
}

/**
 * Words from the card of a lesson word (однокоренные, синонимы, антонимы, устойчивые выражения) are learned too:
 * each goes to the dictionary with a short meaning and two flashcards (узнавание + воспроизведение).
 */
export async function addRelatedWords(id: string): Promise<number> {
  const w = await db.words.get(id)
  if (!w || w.deleted || w.entry.fromCard || w.entry.relatedAdded) return 0
  const e = w.entry
  const main = e.senses[0]?.meaning ?? ''
  const found: { w: string; tr: string; note: string }[] = []
  for (const f of e.family ?? []) { const g = splitGloss(f); if (g) found.push({ ...g, note: `однокоренное к ${w.lemma}` }) }
  for (const a of e.antonyms ?? []) { const g = splitGloss(a); if (g) found.push({ ...g, note: `антоним к ${w.lemma}` }) }
  for (const s of e.synonyms ?? []) if (s.w && main) found.push({ w: s.w.trim(), tr: `≈ ${main}`, note: s.diff ? `синоним к ${w.lemma}: ${s.diff}` : `синоним к ${w.lemma}` })
  for (const i of e.idioms ?? []) if (i.t && i.tr) found.push({ w: i.t.trim(), tr: i.tr.trim(), note: `выражение с ${w.lemma}` })
  let n = 0
  const t = now()
  for (const r of found) {
    if (!r.w || r.w.length > 60) continue
    const rid = wordId(w.lang, r.w)
    // not if it's already in the dictionary or will come in a course lesson
    if (rid === id || courseWordKeys(w.lang).has(normKey(w.lang, r.w)) || (await findDuplicate(w.lang, r.w))) continue
    await db.words.put({
      id: rid, lang: w.lang, lemma: r.w, source: w.source === 'lesson' ? 'lesson' : 'manual',
      entry: { lemma: r.w, fromCard: w.lemma, senses: [{ id: 's1', meaning: r.tr, frequent: true, register: r.note }] },
      tags: [...new Set([...w.tags, `из карточки: ${w.lemma}`])], createdAt: t, updatedAt: t, deleted: false,
    })
    await addCardsForWord(w.lang, rid, ['s1'], ['recognize', 'recall'])
    n++
  }
  const fresh = await db.words.get(id)
  if (fresh) await db.words.put({ ...fresh, entry: { ...fresh.entry, relatedAdded: true }, updatedAt: now() })
  return n
}
