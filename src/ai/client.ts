import { db, getSetting, now, setSetting, uid } from '../core/db'

export interface AiConfig { workerUrl: string; appToken: string; economy: boolean }

/** Karina's own Cloudflare Worker (holds the Gemini key; only this site's origin is allowed). */
export const DEFAULT_WORKER_URL = 'https://lingva-ai.karishechka2000.workers.dev'

export async function aiConfig(): Promise<AiConfig> {
  return {
    workerUrl: ((await getSetting('workerUrl', '')) as string) || DEFAULT_WORKER_URL,
    appToken: (await getSetting('appToken', '')) as string,
    economy: (await getSetting('economy', true)) as boolean,
  }
}

export async function aiAvailable() {
  const c = await aiConfig()
  return !!c.workerUrl
}

export class AiError extends Error {}

/** Asks once per device which data leaves the device before the first AI call. */
let consentResolver: ((ok: boolean) => void) | null = null
export const consentBus = { listeners: new Set<() => void>() }
export function resolveConsent(ok: boolean) { consentResolver?.(ok); consentResolver = null }
async function ensureConsent() {
  if (await getSetting('aiConsent', false)) return
  const ok = await new Promise<boolean>((res) => { consentResolver = res; consentBus.listeners.forEach((l) => l()) })
  if (!ok) throw new AiError('Отправка данных во внешний AI-сервис не разрешена. Изменить можно в Настройках.')
  await setSetting('aiConsent', true)
}

interface GenerateReq {
  system: string
  prompt: string
  json?: boolean
  tier?: 'lite' | 'smart'
  audio?: { mime: string; data: string }
  history?: { role: 'user' | 'model'; text: string }[]
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const c = await aiConfig()
  if (!c.workerUrl) throw new AiError('AI не подключён: укажи адрес Worker в Настройках → AI и голос.')
  await ensureConsent()
  let res: Response | undefined
  // the worker already falls back between models; one more client retry covers short overload spikes
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(c.workerUrl.replace(/\/$/, '') + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(c.appToken ? { authorization: `Bearer ${c.appToken}` } : {}) },
        body: JSON.stringify(body),
      })
    } catch {
      throw new AiError('Нет связи с AI-сервером. Проверь интернет.')
    }
    if (res.status !== 502 || attempt === 1) break
    await new Promise((r) => setTimeout(r, 1500))
  }
  if (!res) throw new AiError('Нет связи с AI-сервером.')
  if (!res.ok) {
    const t = await res.text().catch(() => '')
    if (t.includes('GEMINI_API_KEY is not set')) throw new AiError('В Cloudflare Worker не добавлен ключ Gemini (секрет GEMINI_API_KEY).')
    if (res.status === 429) throw new AiError('Достигнут лимит запросов Gemini. Попробуй позже или включи оплату в Google AI Studio.')
    if (t.includes(' 503') || t.includes('high demand')) throw new AiError('Серверы Gemini сейчас перегружены. Попробуй ещё раз через минуту.')
    throw new AiError(`AI-сервер ответил ошибкой ${res.status}. ${t.slice(0, 200)}`)
  }
  return res.json() as Promise<T>
}

export async function generate<T = string>(req: GenerateReq): Promise<T> {
  const c = await aiConfig()
  const tier = req.tier ?? (c.economy ? 'lite' : 'smart')
  const out = await post<{ text: string; usage?: { in: number; out: number }; model?: string }>('/ai/generate', { ...req, tier })
  await trackUsage(out.usage, out.model)
  if (!req.json) return out.text as T
  try {
    return JSON.parse(out.text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as T
  } catch {
    throw new AiError('AI вернул некорректный ответ. Попробуй ещё раз.')
  }
}

/** Cached generation for deterministic content (lessons, word cards) — never pay twice. */
export async function cached<T>(key: string, kind: string, make: () => Promise<T>): Promise<T> {
  const hit = await db.aiCache.where('key').equals(key).first()
  if (hit) return hit.data as T
  const data = await make()
  await db.aiCache.put({ id: uid(), key, kind, data, at: now(), updatedAt: now() })
  return data
}

export async function tts(text: string, voice: string): Promise<{ mime: string; data: string }> {
  return post('/ai/tts', { text, voice })
}

export async function dictLookup(lang: string, word: string): Promise<{ extract: string; url: string } | null> {
  try { return await post('/dict', { lang, word }) } catch { return null }
}

async function trackUsage(u?: { in: number; out: number }, model?: string) {
  if (!u) return
  const month = new Date().toISOString().slice(0, 7)
  const key = `usage:${month}`
  const cur = (await getSetting(key, { in: 0, out: 0, calls: 0, model: '' })) as { in: number; out: number; calls: number; model: string }
  await setSetting(key, { in: cur.in + u.in, out: cur.out + u.out, calls: cur.calls + 1, model: model ?? cur.model })
}

/** Approximate USD cost by Gemini list price (per 1M tokens), Nov 2026. */
export const PRICE: Record<string, [number, number]> = {
  'gemini-2.5-flash-lite': [0.1, 0.4],
  'gemini-3.1-flash-lite': [0.25, 1.5],
  'gemini-3.5-flash-lite': [0.3, 2.5],
  'gemini-3-flash-preview': [0.5, 3],
}
export function estimateCost(u: { in: number; out: number; model: string }) {
  const p = PRICE[u.model] ?? PRICE['gemini-2.5-flash-lite']
  return (u.in * p[0] + u.out * p[1]) / 1e6
}
