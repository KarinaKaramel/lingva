import type { Lang } from '../core/types'
import { LANG_META } from '../content/languages'
import { db, getSetting } from '../core/db'
import { tts as aiTts, aiAvailable } from '../ai/client'

// ---------- Text-to-speech ----------
let voicesCache: SpeechSynthesisVoice[] = []
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof speechSynthesis === 'undefined') return Promise.resolve([])
  const v = speechSynthesis.getVoices()
  if (v.length) { voicesCache = v; return Promise.resolve(v) }
  return new Promise((res) => {
    const done = () => { voicesCache = speechSynthesis.getVoices(); res(voicesCache) }
    speechSynthesis.onvoiceschanged = done
    setTimeout(done, 800)
  })
}

export async function voicesFor(lang: Lang) {
  const all = voicesCache.length ? voicesCache : await loadVoices()
  return all.filter((v) => v.lang.toLowerCase().startsWith(lang))
}

export async function bcp47(lang: Lang) {
  const p = await db.profiles.get(lang)
  const meta = LANG_META[lang]
  return meta.variants.find((v) => v.id === p?.variant)?.tts ?? meta.tts
}

export const ttsSupported = () => typeof speechSynthesis !== 'undefined'

// Novelty / legacy robotic voices shipped with macOS & iOS — never pick them automatically.
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|fred|junior|kathy|ralph)\b/i

export type VoiceQuality = 'premium' | 'enhanced' | 'online' | 'standard' | 'novelty'
export function voiceQuality(v: Pick<SpeechSynthesisVoice, 'name' | 'voiceURI' | 'localService'>): VoiceQuality {
  const id = `${v.name} ${v.voiceURI}`
  if (NOVELTY.test(v.name)) return 'novelty'
  if (/premium|высок|високої|natural|neural/i.test(id)) return 'premium'
  if (/enhanced|улучш|покращ|siri/i.test(id)) return 'enhanced'
  if (/google|microsoft.*online/i.test(id) || v.localService === false) return 'online'
  return 'standard'
}
const QUALITY_SCORE: Record<VoiceQuality, number> = { premium: 40, enhanced: 30, online: 25, standard: 10, novelty: -100 }
export const QUALITY_LABEL: Record<VoiceQuality, string> = { premium: 'высокое качество', enhanced: 'улучшенный', online: 'онлайн', standard: 'обычный', novelty: 'игрушечный' }

/** Best available free device/browser voice: quality first, then exact region (en-GB vs en-US). */
export function rankVoices(voices: SpeechSynthesisVoice[], code: string) {
  const score = (v: SpeechSynthesisVoice) => QUALITY_SCORE[voiceQuality(v)] + (v.lang.replace('_', '-').toLowerCase() === code.toLowerCase() ? 5 : 0) + (v.default ? 1 : 0)
  return [...voices].sort((a, b) => score(b) - score(a))
}

const audioCache = new Map<string, string>()
let currentAudio: HTMLAudioElement | null = null

export async function speak(text: string, lang: Lang, rate?: number) {
  stopSpeaking()
  const r = rate ?? ((await getSetting('ttsRate', 0.95)) as number)
  const engine = (await getSetting('ttsEngine', 'browser')) as 'browser' | 'gemini'
  if (engine === 'gemini' && (await aiAvailable())) {
    try {
      const key = `${lang}|${text}`
      let url = audioCache.get(key)
      if (!url) {
        const a = await aiTts(text, await bcp47(lang))
        url = `data:${a.mime};base64,${a.data}`
        audioCache.set(key, url)
      }
      currentAudio = new Audio(url)
      currentAudio.playbackRate = r
      await currentAudio.play()
      return
    } catch { /* fall back to the browser voice */ }
  }
  if (!ttsSupported()) throw new Error('Озвучка не поддерживается этим браузером.')
  const code = await bcp47(lang)
  const voices = await voicesFor(lang)
  const preferred = (await getSetting(`voice:${lang}`, '')) as string
  const u = new SpeechSynthesisUtterance(text)
  u.lang = code
  u.rate = r
  u.voice = voices.find((v) => v.voiceURI === preferred) ?? rankVoices(voices, code)[0] ?? null
  await new Promise<void>((res) => { u.onend = () => res(); u.onerror = () => res(); speechSynthesis.speak(u) })
}

export function stopSpeaking() {
  if (ttsSupported()) speechSynthesis.cancel()
  currentAudio?.pause()
  currentAudio = null
}

// ---------- Speech-to-text ----------
type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void; onerror: (e: { error: string }) => void; onend: () => void }
const SRClass = (): (new () => SR) | undefined =>
  (globalThis as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition
  ?? (globalThis as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition

export const browserSttSupported = () => !!SRClass()
export const recorderSupported = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** Live browser recognition (free; on iPhone requires Siri & Dictation enabled). */
export function listenBrowser(lang: Lang, onPartial: (t: string) => void): { stop: () => void; done: Promise<string> } {
  const C = SRClass()
  if (!C) throw new Error('Распознавание речи браузером недоступно.')
  const rec = new C()
  rec.lang = LANG_META[lang].tts
  rec.interimResults = true
  rec.continuous = true
  let finalText = ''
  const done = new Promise<string>((res, rej) => {
    rec.onresult = (e) => {
      let interim = ''
      finalText = ''
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalText += r[0].transcript
        else interim += r[0].transcript
      }
      onPartial((finalText + ' ' + interim).trim())
    }
    rec.onerror = (e) => (e.error === 'no-speech' ? res('') : rej(new Error(`Ошибка распознавания: ${e.error}`)))
    rec.onend = () => res(finalText.trim())
  })
  rec.start()
  return { stop: () => rec.stop(), done }
}

/** Records audio and returns 16 kHz mono WAV (base64) — accepted by Gemini on every browser. */
export async function record(): Promise<{ stop: () => Promise<{ mime: string; data: string; url: string; seconds: number }> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mr = new MediaRecorder(stream)
  const chunks: Blob[] = []
  mr.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  mr.start()
  const t0 = Date.now()
  return {
    stop: () => new Promise((res, rej) => {
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        try {
          const blob = new Blob(chunks, { type: mr.mimeType || 'audio/mp4' })
          const wav = await toWav16k(blob)
          const data = await blobToBase64(wav)
          res({ mime: 'audio/wav', data, url: URL.createObjectURL(blob), seconds: (Date.now() - t0) / 1000 })
        } catch (e) { rej(e) }
      }
      mr.stop()
    }),
  }
}

async function toWav16k(blob: Blob): Promise<Blob> {
  const buf = await blob.arrayBuffer()
  const AC = (globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)
  const ctx = new AC()
  const decoded = await ctx.decodeAudioData(buf)
  const rate = 16000
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate)
  const src = off.createBufferSource()
  src.buffer = decoded
  src.connect(off.destination)
  src.start()
  const rendered = await off.startRendering()
  ctx.close()
  const pcm = rendered.getChannelData(0)
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ')
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true)
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true)
  w(36, 'data'); out.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true)
  return new Blob([out], { type: 'audio/wav' })
}

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((res) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).split(',')[1])
    r.readAsDataURL(b)
  })
}
