import { db, getSetting, setSetting, SYNC_TABLES, type Base } from './db'

export const BACKUP_FORMAT = 'lingva-backup'
export interface Backup { format: typeof BACKUP_FORMAT; version: 1; exportedAt: number; tables: Record<string, Base[]>; settings?: Record<string, unknown> }

const LOCAL_SETTINGS = ['minutesPerDay', 'studyDays', 'uiLang', 'ttsRate', 'economy', 'correctionDefault', 'interests']

export async function exportAll(): Promise<Backup> {
  const tables: Record<string, Base[]> = {}
  for (const t of SYNC_TABLES) tables[t] = (await db.table(t).toArray()) as Base[]
  const settings: Record<string, unknown> = {}
  for (const k of LOCAL_SETTINGS) settings[k] = await getSetting(k, undefined)
  return { format: BACKUP_FORMAT, version: 1, exportedAt: Date.now(), tables, settings }
}

/** Merge by id, newer updatedAt wins; tombstones (deleted) propagate. Returns number of changed rows. */
export async function mergeBackup(b: Backup, mode: 'merge' | 'replace' = 'merge'): Promise<number> {
  if (b?.format !== BACKUP_FORMAT) throw new Error('Это не файл резервной копии lingva.')
  let changed = 0
  await db.transaction('rw', SYNC_TABLES.map((t) => db.table(t)), async () => {
    for (const t of SYNC_TABLES) {
      const incoming = b.tables[t] ?? []
      const table = db.table(t)
      if (mode === 'replace') { await table.clear(); await table.bulkPut(incoming); changed += incoming.length; continue }
      const local = new Map(((await table.toArray()) as Base[]).map((r) => [r.id, r]))
      const put = incoming.filter((r) => { const l = local.get(r.id); return !l || (r.updatedAt ?? 0) > (l.updatedAt ?? 0) })
      if (put.length) await table.bulkPut(put)
      changed += put.length
    }
  })
  if (mode === 'replace' && b.settings) for (const [k, v] of Object.entries(b.settings)) if (v !== undefined) await setSetting(k, v)
  return changed
}

export function downloadJson(obj: unknown, name: string) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export async function requestPersistence() {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}

// ---------------- Google sign-in + Drive appDataFolder ----------------
const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata'
const FILE = 'lingva-sync.json'
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void; callback: (r: { access_token?: string; error?: string; expires_in?: number }) => void }
declare global { interface Window { google?: { accounts: { oauth2: { initTokenClient: (c: object) => TokenClient; revoke: (t: string, cb: () => void) => void } } } } }

let token: { value: string; exp: number } | null = null
let client: TokenClient | null = null

function loadGis(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve()
  return new Promise((res, rej) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => res()
    s.onerror = () => rej(new Error('Не удалось загрузить Google Sign-In. Проверь интернет.'))
    document.head.appendChild(s)
  })
}

/** Public OAuth Web client of the Google Cloud project "lingva" (a client ID is not a secret). */
export const DEFAULT_GOOGLE_CLIENT_ID = '461161432318-p58q8crdr5iomt8sbm035r9rhrdumm48.apps.googleusercontent.com'

export async function googleClientId() {
  return ((await getSetting('googleClientId', '')) as string) || (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || DEFAULT_GOOGLE_CLIENT_ID
}

/** Must be called from a user gesture the first time (popup). */
export async function getToken(interactive: boolean): Promise<string> {
  if (token && token.exp > Date.now() + 60_000) return token.value
  const id = await googleClientId()
  if (!id) throw new Error('Не задан Google Client ID (Настройки → Аккаунт). Инструкция — в README.')
  await loadGis()
  const known = (await getSetting('googleUser', null)) !== null
  return new Promise((res, rej) => {
    client = window.google!.accounts.oauth2.initTokenClient({
      client_id: id, scope: SCOPE,
      callback: (r: { access_token?: string; error?: string; expires_in?: number }) => {
        if (r.error || !r.access_token) return rej(new Error('Вход через Google не выполнен.'))
        token = { value: r.access_token, exp: Date.now() + (r.expires_in ?? 3600) * 1000 }
        res(r.access_token)
      },
      error_callback: () => rej(new Error(interactive ? 'Окно входа Google закрыто или заблокировано.' : 'needs-gesture')),
    })
    client.requestAccessToken({ prompt: known && !interactive ? '' : known ? '' : 'consent' })
  })
}

export async function signIn() {
  const t = await getToken(true)
  const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { authorization: `Bearer ${t}` } })
  const u = await r.json() as { email: string; name: string; picture: string }
  await setSetting('googleUser', { email: u.email, name: u.name, picture: u.picture })
  return u
}

export async function signOut() {
  if (token && window.google) window.google.accounts.oauth2.revoke(token.value, () => {})
  token = null
  await setSetting('googleUser', null)
  await setSetting('syncEnabled', false)
}

async function drive(path: string, init: RequestInit = {}, interactive = false) {
  const t = await getToken(interactive)
  const r = await fetch(`https://www.googleapis.com${path}`, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${t}` } })
  if (!r.ok) throw new Error(`Google Drive: ошибка ${r.status}`)
  return r
}

export async function syncNow(interactive = false): Promise<{ pulled: number; pushedAt: number }> {
  const list = await (await drive(`/drive/v3/files?spaces=appDataFolder&q=name='${FILE}'&fields=files(id,modifiedTime)`, {}, interactive)).json() as { files: { id: string }[] }
  const fileId = list.files[0]?.id
  let pulled = 0
  if (fileId) {
    const remote = await (await drive(`/drive/v3/files/${fileId}?alt=media`)).json() as Backup
    pulled = await mergeBackup(remote, 'merge')
  }
  const merged = JSON.stringify(await exportAll())
  if (fileId) {
    await drive(`/upload/drive/v3/files/${fileId}?uploadType=media`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: merged })
  } else {
    const boundary = 'lingva' + Math.random().toString(36).slice(2)
    const body = `--${boundary}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify({ name: FILE, parents: ['appDataFolder'] })}\r\n--${boundary}\r\ncontent-type: application/json\r\n\r\n${merged}\r\n--${boundary}--`
    await drive('/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'content-type': `multipart/related; boundary=${boundary}` }, body })
  }
  try { pulled += await syncLessons() } catch { /* lessons are optional: the main sync already succeeded */ }
  const at = Date.now()
  await setSetting('lastSync', at)
  return { pulled, pushedAt: at }
}

// ---------------- prepared lessons: a separate Drive file, uploaded only when new lessons appear ----------------
const LESSONS_FILE = 'lingva-lessons.json'
interface LessonsFile { format: 'lingva-lessons'; lessons: Record<string, unknown> }

async function syncLessons(): Promise<number> {
  const list = await (await drive(`/drive/v3/files?spaces=appDataFolder&q=name='${LESSONS_FILE}'&fields=files(id,modifiedTime)`)).json() as { files: { id: string; modifiedTime: string }[] }
  const file = list.files[0]
  let remoteKeys = new Set<string>((await getSetting('lessonsRemoteKeys', [])) as string[])
  let pulled = 0
  if (file && file.modifiedTime !== (await getSetting('lessonsRemoteMod', ''))) {
    const remote = await (await drive(`/drive/v3/files/${file.id}?alt=media`)).json() as LessonsFile
    const local = new Set((await db.aiCache.where('kind').equals('lesson').toArray()).map((r) => r.key))
    const add = Object.entries(remote.lessons ?? {}).filter(([k]) => !local.has(k))
    if (add.length) await db.aiCache.bulkPut(add.map(([key, data]) => ({ id: key, key, kind: 'lesson', data, at: Date.now(), updatedAt: Date.now() })))
    pulled = add.length
    remoteKeys = new Set(Object.keys(remote.lessons ?? {}))
    await setSetting('lessonsRemoteMod', file.modifiedTime)
    await setSetting('lessonsRemoteKeys', [...remoteKeys])
  } else if (!file) remoteKeys = new Set()
  const rows = await db.aiCache.where('kind').equals('lesson').toArray()
  if (!rows.some((r) => !remoteKeys.has(r.key))) return pulled
  const body = JSON.stringify({ format: 'lingva-lessons', lessons: Object.fromEntries(rows.map((r) => [r.key, r.data])) } satisfies LessonsFile)
  let mod: string
  if (file) {
    mod = (await (await drive(`/upload/drive/v3/files/${file.id}?uploadType=media&fields=modifiedTime`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body })).json() as { modifiedTime: string }).modifiedTime
  } else {
    const boundary = 'lingva' + Math.random().toString(36).slice(2)
    const mp = `--${boundary}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify({ name: LESSONS_FILE, parents: ['appDataFolder'] })}\r\n--${boundary}\r\ncontent-type: application/json\r\n\r\n${body}\r\n--${boundary}--`
    mod = (await (await drive('/upload/drive/v3/files?uploadType=multipart&fields=modifiedTime', { method: 'POST', headers: { 'content-type': `multipart/related; boundary=${boundary}` }, body: mp })).json() as { modifiedTime: string }).modifiedTime
  }
  await setSetting('lessonsRemoteMod', mod)
  await setSetting('lessonsRemoteKeys', rows.map((r) => r.key))
  return pulled
}
