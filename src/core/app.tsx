import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSetting, now, setSetting, uid, type Profile, type Session } from './db'
import type { Lang } from './types'
import { LANGS } from './types'

interface AppCtx {
  lang: Lang
  setLang: (l: Lang) => void
  profiles: Profile[]
  active: Profile[]
  profile?: Profile
  ready: boolean
}
const Ctx = createContext<AppCtx>(null as unknown as AppCtx)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en')
  const [loaded, setLoaded] = useState(false)
  const profiles = useLiveQuery(() => db.profiles.toArray(), [], undefined)

  useEffect(() => {
    getSetting<Lang>('currentLang', 'en').then((l) => { setLangState(l); setLoaded(true) })
  }, [])

  const setLang = (l: Lang) => { setLangState(l); setSetting('currentLang', l) }
  const list = (profiles ?? []).filter((p) => !p.deleted).sort((a, b) => LANGS.indexOf(a.lang) - LANGS.indexOf(b.lang))
  const active = list.filter((p) => p.active)
  useEffect(() => {
    if (active.length && !active.some((p) => p.lang === lang)) setLang(active[0].lang)
  }, [active.map((p) => p.lang).join(), lang]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Ctx.Provider value={{ lang, setLang, profiles: list, active, profile: list.find((p) => p.lang === lang), ready: loaded && profiles !== undefined }}>
      {children}
    </Ctx.Provider>
  )
}

export async function createProfile(lang: Lang, o: Partial<Profile> = {}) {
  const p: Profile = {
    id: lang, lang, active: true, priority: 3, target: 'B2', track: 'full', tracks: ['full'], correction: 'afterTurn', skills: {},
    variant: lang === 'ar' ? 'msa' : undefined, translit: lang === 'ar' ? true : undefined, updatedAt: now(), ...o,
  }
  await db.profiles.put(p)
  return p
}

export async function updateProfile(lang: Lang, patch: Partial<Profile>) {
  const p = await db.profiles.get(lang)
  if (p) await db.profiles.put({ ...p, ...patch, updatedAt: now() })
}

/** Tracks real study time; call start() when a learning screen opens and end() when it closes. */
export function useSession(lang: Lang, kind: Session['kind']) {
  useEffect(() => {
    const id = uid()
    const start = now()
    let items = 0
    const save = () => {
      const end = now()
      if (end - start < 20_000) return // ignore accidental opens
      db.sessions.put({ id, lang, kind, start, end, items, correct: 0, updatedAt: end })
    }
    const vis = () => document.visibilityState === 'hidden' && save()
    document.addEventListener('visibilitychange', vis)
    const t = setInterval(save, 60_000)
    items = 0
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); save() }
  }, [lang, kind])
}
