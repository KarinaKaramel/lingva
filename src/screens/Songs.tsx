import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { db } from '../core/db'
import type { VocabItem } from '../core/types'
import { LANG_META } from '../content/languages'
import { SONG_WORDS } from '../content/songWords'
import { speak } from '../voice/voice'
import { Btn, Card, Header, Note, Page } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { normKey, saveWord } from '../ui/words'

const lemmaOf = (w: string) => w.replace(/^(.+?) \/ .*$/, '$1').trim()

/** Words from today's songs and casual speech, by language; each can go to the dictionary and flashcards. */
export default function Songs() {
  const { lang } = useApp()
  const rtl = LANG_META[lang].dir === 'rtl'
  const groups = SONG_WORDS[lang]
  const inDict = useLiveQuery(async () => new Set((await db.words.where('lang').equals(lang).filter((w) => !w.deleted).toArray()).map((w) => normKey(lang, w.lemma))), [lang], new Set<string>())
  const has = (v: VocabItem) => inDict.has(normKey(lang, lemmaOf(v.w)))
  const add = (v: VocabItem, group: string) => saveWord(lang, { lemma: lemmaOf(v.w), translit: v.translit, senses: [{ id: 's1', meaning: v.tr, frequent: true, register: v.note, examples: v.ex ? [{ t: v.ex, tr: v.exTr ?? '' }] : [] }] }, 'manual', ['из песен', group])
  const total = groups.reduce((a, g) => a + g.items.length, 0)
  const added = groups.reduce((a, g) => a + g.items.filter(has).length, 0)

  return (
    <>
      <Header title="Слова из песен" sub={`${LANG_META[lang].name} · в словаре ${added} из ${total}`} back right={<LangSwitch />} />
      <Page className="space-y-3">
        <Note>Слова и выражения, которые постоянно звучат в современных песнях и в живой речи. У каждого — где так говорят. Примеры фраз — наши, не строчки из песен. Нажми «+», чтобы учить слово в повторении.</Note>
        {groups.map((g) => {
          const missing = g.items.filter((v) => !has(v))
          return (
            <Card key={g.title} className="!p-0">
              <div className="flex items-center gap-2 px-4 pt-3">
                <p className="flex-1 text-xs font-semibold uppercase tracking-wide text-mute">{g.title}</p>
                {!!missing.length && <Btn variant="ghost" className="!px-3 !py-1 text-sm" onClick={async () => { for (const v of missing) await add(v, g.title) }}>+ Все</Btn>}
              </div>
              <div className="mt-1 divide-y divide-line/70">
                {g.items.map((v, i) => (
                  <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                    <button onClick={() => speak(lemmaOf(v.w), lang)} className="mt-0.5 rounded-full bg-accent-soft px-2 text-accent" aria-label="Прослушать">▶︎</button>
                    <div className="min-w-0 flex-1">
                      <p dir={rtl ? 'rtl' : undefined} className={rtl ? 'ar text-right text-xl' : 'font-medium'}>{v.w}</p>
                      {v.translit && <p className="text-sm italic text-mute">{v.translit}</p>}
                      <p className="text-mute">{v.tr}</p>
                      {v.note && <span className="mt-1 inline-block rounded-full bg-line/60 px-2 py-0.5 text-[11px] text-mute">{v.note}</span>}
                      {v.ex && <p className="mt-1 text-sm"><button className="mr-1 text-accent" onClick={() => speak(v.ex!, lang)}>▶︎</button><span dir={rtl ? 'rtl' : undefined}>{v.ex}</span><span className="block text-xs text-mute">{v.exTr}</span></p>}
                    </div>
                    {has(v)
                      ? <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-good/15 text-good" title="В словаре">✓</span>
                      : <button onClick={() => add(v, g.title)} className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-lg leading-none text-paper" aria-label="Добавить в словарь">+</button>}
                  </div>
                ))}
              </div>
            </Card>
          )
        })}
      </Page>
    </>
  )
}
