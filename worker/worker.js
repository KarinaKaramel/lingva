/**
 * lingva AI proxy — Cloudflare Worker (single file, paste into the dashboard editor or deploy with wrangler).
 * Keeps the Gemini API key on the server. Secrets: GEMINI_API_KEY (required), APP_TOKEN (optional).
 * Vars: ALLOWED_ORIGINS (comma-separated), MODEL_LITE, MODEL_SMART, MODEL_TTS (each may be a comma-separated fallback list).
 */
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models'
const WIKT_LANG = { en: 'English', de: 'German', es: 'Spanish', pl: 'Polish', ar: 'Arabic' }
const DEFAULT_MODELS = 'gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3-flash-preview'
const MAX_BODY = 8 * 1024 * 1024 // audio up to ~4 min of 16 kHz WAV

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || ''
    const allowed = (env.ALLOWED_ORIGINS || 'https://karinakaramel.github.io').split(',').map((s) => s.trim())
    const cors = {
      'access-control-allow-origin': allowed.includes(origin) ? origin : allowed[0],
      'access-control-allow-headers': 'content-type, authorization',
      'access-control-allow-methods': 'POST, OPTIONS',
      'vary': 'origin',
    }
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'content-type': 'application/json' } })

    if (req.method !== 'POST') return json({ error: 'method' }, 405)
    if (origin && !allowed.includes(origin)) return json({ error: 'origin not allowed' }, 403)
    // APP_TOKEN is optional extra protection; without it access is limited by ALLOWED_ORIGINS (browser origin)
    if (env.APP_TOKEN && req.headers.get('authorization') !== `Bearer ${env.APP_TOKEN}`) return json({ error: 'unauthorized' }, 401)
    if (!env.APP_TOKEN && !allowed.includes(origin)) return json({ error: 'origin required' }, 403)
    if (Number(req.headers.get('content-length') || 0) > MAX_BODY) return json({ error: 'too large' }, 413)
    if (!env.GEMINI_API_KEY) return json({ error: 'GEMINI_API_KEY is not set' }, 500)

    const url = new URL(req.url)
    let body
    try { body = await req.json() } catch { return json({ error: 'bad json' }, 400) }

    try {
      if (url.pathname === '/ai/generate') return json(await generate(env, body))
      if (url.pathname === '/ai/tts') return json(await tts(env, body))
      if (url.pathname === '/dict') return json(await wiktionary(body))
      return json({ error: 'not found' }, 404)
    } catch (e) {
      const status = e.status || 502
      return json({ error: String(e.message || e) }, status)
    }
  },
}

// Models that recently answered 503/429/404 are skipped for a few minutes (per worker instance).
const cooldown = new Map()
const COOLDOWN_MS = 5 * 60 * 1000
const RETRYABLE = new Set([404, 429, 500, 503, 504])

async function callGeminiOnce(env, model, payload) {
  const r = await fetch(`${GEMINI}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify(payload),
  })
  if (!r.ok) {
    const t = await r.text()
    const err = new Error(`Gemini ${r.status} (${model}): ${t.slice(0, 300)}`)
    err.status = r.status === 429 ? 429 : 502
    err.retryable = RETRYABLE.has(r.status)
    throw err
  }
  return r.json()
}

/** Tries models in order (comma-separated list); overloaded ones fall back to the next. */
async function callGemini(env, models, payload) {
  const list = String(models).split(',').map((m) => m.trim()).filter(Boolean)
  const now = Date.now()
  const fresh = list.filter((m) => !(cooldown.get(m) > now))
  const order = fresh.length ? fresh : list
  let lastErr
  for (const model of order) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await callGeminiOnce(env, model, payload)
        data.__model = model
        return data
      } catch (e) {
        lastErr = e
        if (!e.retryable) throw e
        if (attempt === 0 && !String(e.message).includes(' 404 ')) await new Promise((r) => setTimeout(r, 600))
        else break
      }
    }
    cooldown.set(model, Date.now() + COOLDOWN_MS)
  }
  throw lastErr
}

async function generate(env, b) {
  const models = b.tier === 'smart' ? (env.MODEL_SMART || DEFAULT_MODELS) : (env.MODEL_LITE || DEFAULT_MODELS)
  const userParts = [{ text: String(b.prompt || '') }]
  if (b.audio && b.audio.data) userParts.push({ inlineData: { mimeType: b.audio.mime || 'audio/wav', data: b.audio.data } })
  const contents = [
    ...(Array.isArray(b.history) ? b.history.slice(-12) : []).map((h) => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: String(h.text || '') }] })),
    { role: 'user', parts: userParts },
  ]
  const data = await callGemini(env, models, {
    systemInstruction: b.system ? { parts: [{ text: String(b.system) }] } : undefined,
    contents,
    generationConfig: { temperature: b.json ? 0.4 : 0.7, responseMimeType: b.json ? 'application/json' : 'text/plain', maxOutputTokens: 8192 },
  })
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('')
  const u = data.usageMetadata || {}
  return { text, model: data.__model, usage: { in: u.promptTokenCount || 0, out: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0) } }
}

async function tts(env, b) {
  const data = await callGemini(env, env.MODEL_TTS || 'gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts', {
    contents: [{ parts: [{ text: String(b.text || '').slice(0, 2000) }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: b.voiceName || 'Kore' } } } },
  })
  const part = (data.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData)
  if (!part) throw new Error('no audio')
  // Gemini returns raw 16-bit PCM, 24 kHz mono → wrap into WAV
  const pcm = Uint8Array.from(atob(part.inlineData.data), (c) => c.charCodeAt(0))
  return { mime: 'audio/wav', data: toBase64(wav(pcm, 24000)) }
}

function wav(pcm, rate) {
  const h = new DataView(new ArrayBuffer(44))
  const w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ')
  h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, rate, true)
  h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true)
  const out = new Uint8Array(44 + pcm.length)
  out.set(new Uint8Array(h.buffer), 0)
  out.set(pcm, 44)
  return out
}

function toBase64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** English Wiktionary (CC BY-SA): returns the plain-text section for the requested language. */
async function wiktionary(b) {
  const lang = WIKT_LANG[b.lang]
  const word = String(b.word || '').trim()
  if (!lang || !word) return null
  const api = `https://en.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(word)}`
  const r = await fetch(api, { headers: { 'user-agent': 'lingva-learning-app/1.0 (personal use)' } })
  if (!r.ok) return null
  const d = await r.json()
  const page = Object.values(d.query?.pages || {})[0]
  const text = page?.extract || ''
  const start = text.indexOf(`== ${lang} ==`)
  if (start < 0) return null
  const rest = text.slice(start + lang.length + 6)
  const end = rest.search(/\n== [^=]+ ==\n/)
  return { extract: (end > 0 ? rest.slice(0, end) : rest).slice(0, 6000), url: `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}#${lang}` }
}
