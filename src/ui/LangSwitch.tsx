import { useState } from 'react'
import { useApp } from '../core/app'
import { LANG_META } from '../content/languages'
import { LangBadge, Sheet } from './kit'
import { cefrLabel } from '../core/types'

/** Switching language keeps every other language's progress and paused lessons intact. */
export function LangSwitch() {
  const { lang, setLang, active } = useApp()
  const [open, setOpen] = useState(false)
  if (!active.length) return null
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 rounded-xl border border-line bg-card px-2 py-1" aria-label="Сменить язык">
        <LangBadge lang={lang} /><span className="text-xs text-mute">▾</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Язык">
        <div className="space-y-2">
          {active.map((p) => (
            <button key={p.lang} onClick={() => { setLang(p.lang); setOpen(false) }} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left ${p.lang === lang ? 'border-accent bg-accent-soft' : 'border-line bg-card'}`}>
              <LangBadge lang={p.lang} /><span className="flex-1">{LANG_META[p.lang].name}</span><span className="text-sm text-mute">{p.overall ? cefrLabel(p.overall) : '—'}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </>
  )
}
