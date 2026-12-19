import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../core/app'
import { db, getSetting, now, type Word } from '../core/db'
import { CEFR, cefrLabel } from '../core/types'
import { LANG_META } from '../content/languages'
import { aiAvailable } from '../ai/client'
import { MODE_LABEL, retrievability } from '../learning/srs'
import { downloadJson } from '../core/sync'
import { Btn, Card, Empty, Header, Note, Page, Pill, Seg, Sheet } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { ManualWord, WordEntryView, WordSheet, saveWord, removeAutoLessonWords, wordsAutoDefault, wordsAutoKey, enrichWord, needsEnrich, needsRelated, addRelatedWords, countDuplicates, dedupeDictionary } from '../ui/words'

export default function Dictionary() {
  const { lang } = useApp()
  const nav = useNavigate()
  const words = useLiveQuery(() => db.words.where('lang').equals(lang).filter((w) => !w.deleted).toArray(), [lang], [])
  const [q, setQ] = useState('')
  const autoWords = useLiveQuery(() => getSetting<boolean>(wordsAutoKey(lang), wordsAutoDefault(lang)), [lang], true)
  const autoAdded = words.filter((w) => w.source === 'lesson').length
  const toEnrich = words.filter((w) => needsEnrich(w) || needsRelated(w))
  const dups = countDuplicates(words)
  const [dedupMsg, setDedupMsg] = useState('')
  const [enrichLeft, setEnrichLeft] = useState<number | null>(null)
  const [aiOk, setAiOk] = useState(false)
  useEffect(() => { aiAvailable().then(setAiOk) }, [])
  const [tag, setTag] = useState('')
  const [level, setLevel] = useState('')
  const [pos, setPos] = useState('')
  const [open, setOpen] = useState<Word | null>(null)
  const [adding, setAdding] = useState<'none' | 'lookup' | 'manual' | 'import'>('none')
  const tags = useMemo(() => [...new Set(words.flatMap((w) => w.tags))].sort(), [words])
  const poses = useMemo(() => [...new Set(words.map((w) => w.entry.pos).filter(Boolean) as string[])].sort(), [words])
  const ql = q.toLowerCase()
  const list = words
    .filter((w) => !q || w.lemma.toLowerCase().includes(ql) || w.entry.senses.some((s) => s.meaning.toLowerCase().includes(ql)))
    .filter((w) => !tag || w.tags.includes(tag))
    .filter((w) => !level || w.entry.cefr === level)
    .filter((w) => !pos || w.entry.pos === pos)
    .sort((a, b) => b.createdAt - a.createdAt)

  const exportCsv = () => {
    const rows = [['word', 'meanings', 'tags', 'level'], ...words.map((w) => [w.lemma, w.entry.senses.map((s) => s.meaning).join('; '), w.tags.join(', '), w.entry.cefr ?? ''])]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `словарь-${lang}.csv`; a.click()
  }

  return (
    <>
      <Header title="Словарь" sub={`${words.length} слов и выражений`} right={<LangSwitch />} />
      <Page className="space-y-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по слову или переводу" className="w-full rounded-xl border border-line bg-card px-3 py-2" dir="auto" />
        <div className="flex flex-wrap gap-2 text-sm">
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded-xl border border-line bg-card px-2 py-1.5"><option value="">Все подборки</option>{tags.map((t) => <option key={t}>{t}</option>)}</select>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-xl border border-line bg-card px-2 py-1.5"><option value="">Все уровни</option>{CEFR.map((c) => <option key={c} value={c}>{cefrLabel(c)}</option>)}</select>
          {!!poses.length && <select value={pos} onChange={(e) => setPos(e.target.value)} className="rounded-xl border border-line bg-card px-2 py-1.5"><option value="">Части речи</option>{poses.map((p) => <option key={p}>{p}</option>)}</select>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => setAdding('lookup')}>+ Слово</Btn>
          <Btn variant="ghost" onClick={() => setAdding('import')}>Импорт списка</Btn>
          <Btn variant="ghost" onClick={() => nav('/songs')}>♪ Из песен</Btn>
          {!!words.length && <Btn variant="ghost" disabled={!dups} onClick={async () => {
            if (!window.confirm(`Объединить ${dups} дубл. в словаре? У каждого слова останется одна запись — та, где есть прогресс повторения (или самая ранняя); подборки объединятся.`)) return
            const n = await dedupeDictionary(lang)
            setDedupMsg(n ? `Удалено дубликатов: ${n}` : 'Дубликатов нет')
          }}>{dups ? `Удалить дубликаты (${dups})` : 'Дубликатов нет'}</Btn>}
          {!!words.length && <><Btn variant="ghost" onClick={exportCsv}>CSV</Btn><Btn variant="ghost" onClick={() => downloadJson(words, `словарь-${lang}.json`)}>JSON</Btn></>}
        </div>
        {toEnrich.length > 0 && aiOk && (
          <Note>
            {toEnrich.length} слов из уроков ещё без полной карточки или без слов из неё.{' '}
            {enrichLeft !== null ? <span>Дополняю… осталось {enrichLeft}</span> : <button className="underline" onClick={async () => {
              const ids = toEnrich.map((w) => w.id)
              setEnrichLeft(ids.length)
              for (const id of ids) { const w = await db.words.get(id); if (w && needsEnrich(w)) await enrichWord(id).catch(() => false); else await addRelatedWords(id).catch(() => 0); setEnrichLeft((n) => (n ?? 1) - 1) }
              setEnrichLeft(null)
            }}>Дополнить карточки и добавить слова из них</button>}
          </Note>
        )}
        {!autoWords && autoAdded > 0 && (
          <Note>
            {autoAdded} слов попали сюда из уроков автоматически. Теперь слова уроков добавляешь ты — кнопкой «+» у слова.{' '}
            <button className="underline" onClick={async () => { if (window.confirm(`Убрать ${autoAdded} автоматически добавленных слов и их карточки из повторения? Слова, которые ты добавила сама, останутся.`)) await removeAutoLessonWords(lang) }}>Убрать их</button>
          </Note>
        )}
        {dedupMsg && <Note tone="good">{dedupMsg}</Note>}
        {!list.length && <Empty title={words.length ? 'Ничего не найдено' : 'Словарь пуст'} text="Нажимай на любое слово в уроках и текстах — карточка откроется, и слово можно сохранить." />}
        <Card className="!p-0">
          {list.map((w) => (
            <button key={w.id} onClick={() => setOpen(w)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left last:border-0">
              <span className="min-w-0 flex-1">
                <span dir={LANG_META[lang].dir} className={`block font-medium ${lang === 'ar' ? 'ar' : ''}`}>{w.lemma}</span>
                <span className="block truncate text-sm text-mute">{w.entry.senses.map((s) => s.meaning).join('; ')}</span>
              </span>
              <span className="flex flex-col items-end gap-1">{w.entry.cefr && <Pill tone="accent">{cefrLabel(w.entry.cefr)}</Pill>}{w.tags.slice(0, 1).map((t) => <Pill key={t}>{t}</Pill>)}</span>
            </button>
          ))}
        </Card>
      </Page>
      {open && <WordDetail w={open} onClose={() => setOpen(null)} />}
      {adding === 'lookup' && <Lookup lang={lang} onClose={() => setAdding('none')} />}
      {adding === 'import' && <Import lang={lang} onClose={() => setAdding('none')} />}
    </>
  )
}

function WordDetail({ w: initial, onClose }: { w: Word; onClose: () => void }) {
  const w = useLiveQuery(() => db.words.get(initial.id), [initial.id], initial) ?? initial
  const cards = useLiveQuery(() => db.cards.where('wordId').equals(w.id).filter((c) => !c.deleted).toArray(), [w.id], [])
  const [tags, setTags] = useState(w.tags.join(', '))
  const [enriching, setEnriching] = useState(false)
  useEffect(() => {
    const e = initial.entry
    if (!(needsEnrich(initial) || (e.fromCard && !e.enriched && !e.aiGenerated))) return
    let alive = true
    aiAvailable().then((ok) => {
      if (!ok || !alive) return
      setEnriching(true)
      enrichWord(initial.id).catch(() => false).finally(() => { if (alive) setEnriching(false) })
    })
    return () => { alive = false }
  }, [initial.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open onClose={onClose} title={w.lemma}>
      <WordEntryView lang={w.lang} e={w.entry} />
      {enriching && <p className="mt-2 text-sm text-mute">Дополняю карточку: все значения, примеры, формы…</p>}
      <div className="mt-4 space-y-2">
        <p className="text-xs font-semibold uppercase text-mute">Знание по навыкам</p>
        {cards.map((c) => {
          const sense = w.entry.senses.find((s) => s.id === c.senseId)
          const r = retrievability(c)
          return <div key={c.id} className="flex items-center gap-2 text-sm"><span className="w-32 shrink-0">{MODE_LABEL[c.mode]}</span><span className="min-w-0 flex-1 truncate text-mute">{sense?.meaning}</span><span className="text-xs">{c.fsrs.reps ? `${Math.round(r * 100)}%` : 'новая'}</span></div>
        })}
        <label className="block pt-2 text-sm">Подборки (теги)<input value={tags} onChange={(e) => setTags(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2" /></label>
        <div className="flex gap-2">
          <Btn variant="soft" onClick={async () => { await db.words.put({ ...w, tags: tags.split(',').map((t) => t.trim()).filter(Boolean), updatedAt: now() }); onClose() }}>Сохранить теги</Btn>
          <Btn variant="danger" onClick={async () => {
            await db.words.put({ ...w, deleted: true, updatedAt: now() })
            const cs = await db.cards.where('wordId').equals(w.id).toArray()
            await db.cards.bulkPut(cs.map((c) => ({ ...c, deleted: true, updatedAt: now() })))
            onClose()
          }}>Удалить</Btn>
        </div>
      </div>
    </Sheet>
  )
}

function Lookup({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const [w, setW] = useState('')
  const [go, setGo] = useState('')
  const [ai, setAi] = useState<boolean | null>(null)
  useEffect(() => { aiAvailable().then(setAi) }, [])
  if (go) return <WordSheet lang={lang} word={go} onClose={onClose} />
  return (
    <Sheet open onClose={onClose} title="Новое слово">
      {ai ? (
        <form onSubmit={(e) => { e.preventDefault(); if (w.trim()) setGo(w.trim()) }} className="space-y-2">
          <input autoFocus value={w} onChange={(e) => setW(e.target.value)} placeholder="Слово или выражение" dir={LANG_META[lang].dir} className="w-full rounded-xl border border-line bg-card px-3 py-2" />
          <Btn type="submit" disabled={!w.trim()}>Найти значения</Btn>
          <p className="text-xs text-mute">Карточка составляется AI на основе Wiktionary, со ссылками для проверки.</p>
        </form>
      ) : ai === false ? <ManualWord lang={lang} onSaved={onClose} /> : null}
    </Sheet>
  )
}

function Import({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const [text, setText] = useState('')
  const [tag, setTag] = useState('импорт')
  const [mode, setMode] = useState<'dash' | 'tab'>('dash')
  const [n, setN] = useState<number | null>(null)
  const parse = () => text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [w, ...rest] = mode === 'tab' ? l.split(/\t|;/) : l.split(/\s[—–-]\s|\t|;/)
    return { w: w?.trim(), tr: rest.join(' ').trim() }
  }).filter((x) => x.w && x.tr)
  return (
    <Sheet open onClose={onClose} title="Импорт списка слов">
      {n !== null ? <Note tone="good">Импортировано: {n}. Слова добавлены в повторение.</Note> : (
        <div className="space-y-2">
          <Seg value={mode} onChange={setMode} options={[{ v: 'dash', l: 'слово — перевод' }, { v: 'tab', l: 'Таблица (Tab или ;)' }]} />
          <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-line bg-card p-3 text-sm" placeholder={'issue — вопрос; выпуск; проблема\ndeadline — срок'} />
          <input value={tag} onChange={(e) => setTag(e.target.value)} className="w-full rounded-xl border border-line bg-card px-3 py-2" placeholder="Подборка" />
          <p className="text-xs text-mute">Распознано строк: {parse().length}. Значения через «;» станут отдельными значениями слова.</p>
          <Btn disabled={!parse().length} onClick={async () => {
            const rows = parse()
            for (const r of rows) await saveWord(lang, { lemma: r.w!, senses: r.tr.split(/[;,]\s*/).filter(Boolean).map((m, i) => ({ id: `s${i + 1}`, meaning: m, frequent: true })) }, 'import', tag ? [tag] : [])
            setN(rows.length)
          }}>Импортировать</Btn>
        </div>
      )}
    </Sheet>
  )
}

type Lang = import('../core/types').Lang
