import { useState } from 'react'
import { useApp } from '../core/app'
import type { Lang } from '../core/types'
import { COMPARE, MULTI } from '../content/compare'
import { LANG_META } from '../content/languages'
import { Btn, Card, Header, LangBadge, Note, Page, Seg } from '../ui/kit'
import { Exercise } from '../ui/Exercise'
import { recordAttempt } from '../learning/progress'

export default function Compare() {
  const { active } = useApp()
  const [tab, setTab] = useState<'tables' | 'switch'>('tables')
  const langs = active.map((p) => p.lang)
  return (
    <>
      <Header title="Сравнение языков" back />
      <Page className="space-y-4">
        <Seg value={tab} onChange={setTab} options={[{ v: 'tables', l: 'Таблицы' }, { v: 'switch', l: 'Одна мысль — все языки' }]} />
        {tab === 'tables' ? COMPARE.map((t) => (
          <Card key={t.title} className="overflow-x-auto">
            <p className="font-medium">{t.title}</p>
            {t.note && <p className="mb-2 text-xs text-mute">{t.note}</p>}
            <table className="w-full text-sm">
              <thead><tr><th className="p-1.5 text-left text-xs text-mute"></th>{langs.map((l) => <th key={l} className="p-1.5 text-left"><LangBadge lang={l} /></th>)}</tr></thead>
              <tbody>{t.rows.map((r) => (
                <tr key={r.label} className="border-t border-line align-top"><td className="p-1.5 text-xs text-mute">{r.label}</td>{langs.map((l) => <td key={l} dir={l === 'ar' && /[؀-ۿ]/.test(r.cells[l] ?? '') ? 'rtl' : undefined} className={`p-1.5 ${l === 'ar' ? 'ar' : ''}`}>{r.cells[l] ?? '—'}</td>)}</tr>
              ))}</tbody>
            </table>
          </Card>
        )) : <Switcher langs={langs} />}
      </Page>
    </>
  )
}

/** Same idea in every active language — one at a time, each in its own colour block to keep languages separate. */
function Switcher({ langs }: { langs: Lang[] }) {
  const [n, setN] = useState(0)
  const [i, setI] = useState(0)
  const item = MULTI[n % MULTI.length]
  const lang = langs[i]
  if (!langs.length) return <Note>Добавь языки в «Мои языки».</Note>
  return (
    <div className="space-y-3">
      <Note>Выражай мысль по очереди на каждом языке. Перед следующим — коротко «переключись»: вспомни, как звучит этот язык. Так тренируется переключение без смешения.</Note>
      <Card><p className="text-xs text-mute">Мысль</p><p className="text-lg font-medium">{item.ru}</p></Card>
      {i < langs.length ? (
        <Card className="border-l-4" >
          <div className="mb-2 flex items-center gap-2" style={{ color: LANG_META[lang].color }}><LangBadge lang={lang} /><span className="font-medium">{LANG_META[lang].name}</span><span className="ml-auto text-xs text-mute">{i + 1} / {langs.length}</span></div>
          <Exercise key={`${n}-${lang}`} ex={{ id: `multi-${n}-${lang}`, t: 'translate', dir: 'to', src: item.ru, a: item.a[lang], err: 'langMix' }} lang={lang} onDone={async (r) => { await recordAttempt({ lang, exType: 'translate', skill: 'expression', score: r.score, hint: false, ms: r.ms, at: Date.now(), verified: r.verified }); setI(i + 1) }} />
        </Card>
      ) : (
        <Card className="space-y-2">
          <p className="font-medium">Готово! Все варианты:</p>
          {langs.map((l) => <p key={l} dir={LANG_META[l].dir} className={l === 'ar' ? 'ar' : ''}><LangBadge lang={l} /> {item.a[l][0]}</p>)}
          <Btn onClick={() => { setN(n + 1); setI(0) }}>Следующая мысль</Btn>
        </Card>
      )}
    </div>
  )
}
