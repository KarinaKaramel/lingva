import { expect, test } from 'vitest'
import { SONG_WORDS } from './songWords'

test('song words: every language has words with meanings and notes, no duplicates', () => {
  for (const [lang, groups] of Object.entries(SONG_WORDS)) {
    const items = groups.flatMap((g) => g.items)
    expect(items.length, lang).toBeGreaterThanOrEqual(20)
    for (const v of items) { expect(v.w && v.tr, `${lang} ${v.w}`).toBeTruthy(); expect(v.tr.includes('||'), v.w).toBe(false) }
    const ws = items.map((v) => v.w.toLowerCase())
    expect(new Set(ws).size, lang).toBe(ws.length)
  }
})
