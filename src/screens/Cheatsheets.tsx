import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../core/app'
import { db, now, setSetting } from '../core/db'
import type { Lang } from '../core/types'
import { cefrLabel } from '../core/types'
import { AUTHORED_LESSONS, topicById } from '../content'
import { allCachedAiLessons } from '../learning/lessons'
import { Btn, Card, Empty, Header, Page, Pill, Seg } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'
import { Md } from '../ui/Md'

export function exportMd(md: string, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }))
  a.download = name.replace(/[\\/:*?"<>|]/g, '_')
  a.click()
  setSetting('lastExport', Date.now())
}

export function FavButton({ lang, refId }: { lang: Lang; refId: string }) {
  const fav = useLiveQuery(() => db.favorites.get(`cs|${refId}`), [refId])
  const on = fav && !fav.deleted
  return (
    <button aria-label="В избранное" onClick={() => db.favorites.put({ id: `cs|${refId}`, lang, kind: 'cheatsheet', ref: refId, at: now(), updatedAt: now(), deleted: !!on })} className={`text-xl ${on ? 'text-warn' : 'text-mute'}`}>{on ? '★' : '☆'}</button>
  )
}

export default function Cheatsheets() {
  const { lang } = useApp()
  const nav = useNavigate()
  const [filter, setFilter] = useState<'all' | 'fav'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const ai = useLiveQuery(() => allCachedAiLessons(lang), [lang], [])
  const favs = useLiveQuery(() => db.favorites.where('lang').equals(lang).filter((f) => !f.deleted).toArray(), [lang], [])
  const lessons = [...AUTHORED_LESSONS.filter((l) => l.lang === lang), ...ai].filter((l) => filter === 'all' || favs.some((f) => f.ref === l.id))
  const all = lessons.map((l) => `${l.cheatsheet}`).join('\n\n---\n\n')
  return (
    <>
      <Header title="Шпаргалки" back right={<LangSwitch />} />
      <Page className="space-y-3">
        <div className="flex items-center gap-2"><Seg value={filter} onChange={setFilter} options={[{ v: 'all', l: 'Все' }, { v: 'fav', l: 'Избранное' }]} />
          {!!lessons.length && <Btn variant="ghost" className="ml-auto !px-3 !py-1.5 text-sm" onClick={() => exportMd(all, `шпаргалки-${lang}.md`)}>Экспорт .md</Btn>}
        </div>
        {!lessons.length && <Empty title={filter === 'fav' ? 'В избранном пусто' : 'Шпаргалок пока нет'} text="Шпаргалка появляется после каждой темы с уроком." action={<Btn variant="soft" onClick={() => nav('/program')}>К программе</Btn>} />}
        {lessons.map((l) => {
          const t = topicById(l.topicId)
          return (
            <Card key={l.id}>
              <div className="flex items-center gap-2">
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === l.id ? null : l.id)}>
                  <p className="font-medium">{t?.title ?? l.title}</p>
                  <p className="text-xs text-mute">{t ? cefrLabel(t.level) : ''} {l.source === 'ai' && <Pill tone="warn">AI</Pill>}</p>
                </button>
                <FavButton lang={lang} refId={l.id} />
              </div>
              {open === l.id && <div className="mt-3 border-t border-line pt-3"><Md text={l.cheatsheet} /><div className="mt-2 flex gap-2"><Btn variant="ghost" className="text-sm" onClick={() => exportMd(l.cheatsheet, `${t?.title ?? l.title}.md`)}>.md</Btn><Btn variant="ghost" className="text-sm" onClick={() => window.print()}>PDF / печать</Btn></div></div>}
            </Card>
          )
        })}
      </Page>
    </>
  )
}
