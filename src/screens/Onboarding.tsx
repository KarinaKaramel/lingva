import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Cefr, Lang } from '../core/types'
import { CEFR, LANGS, cefrLabel } from '../core/types'
import { createProfile, useApp } from '../core/app'
import { setSetting } from '../core/db'
import type { Track } from '../core/db'
import { LANG_META } from '../content/languages'
import { Btn, Card, LangBadge, Page, Seg } from '../ui/kit'

export const TRACKS: { v: Track; l: string }[] = [
  { v: 'full', l: 'Полное изучение' }, { v: 'restore', l: 'Восстановление' }, { v: 'maintain', l: 'Поддержание' },
  { v: 'speaking', l: 'Разговорная речь' }, { v: 'intensive', l: 'Интенсив' }, { v: 'vocab', l: 'Словарный запас' },
  { v: 'professional', l: 'Профессиональный' }, { v: 'exam', l: 'Подготовка к экзамену' }, { v: 'gaps', l: 'Грамматические пробелы' },
]

interface Choice { self: Cefr; target: Cefr; priority: 1 | 2 | 3 | 4 | 5; tracks: Track[]; variant?: string }

export default function Onboarding() {
  const nav = useNavigate()
  const { setLang } = useApp()
  const [step, setStep] = useState(0)
  const [chosen, setChosen] = useState<Partial<Record<Lang, Choice>>>({})
  const [minutes, setMinutes] = useState(45)
  const langs = LANGS.filter((l) => chosen[l])

  const toggle = (l: Lang) => setChosen((c) => {
    const n = { ...c }
    if (n[l]) delete n[l]
    else n[l] = { self: 'PreA1', target: 'B2', priority: 3, tracks: ['full'], variant: LANG_META[l].variants[0].id }
    return n
  })
  const upd = (l: Lang, p: Partial<Choice>) => setChosen((c) => ({ ...c, [l]: { ...c[l]!, ...p } }))

  const finish = async () => {
    for (const l of langs) {
      const c = chosen[l]!
      await createProfile(l, { priority: c.priority, target: c.target, track: c.tracks[0], tracks: c.tracks, variant: c.variant, overall: c.self, levelSource: 'self', skills: {}, selfLevel: c.self })
    }
    await setSetting('minutesPerDay', minutes)
    await setSetting('studyDays', [0, 1, 2, 3, 4, 5, 6])
    setLang(langs[0])
    nav('/')
  }

  return (
    <Page className="safe-top pt-8">
      <p className="font-serif text-3xl italic">lingva.</p>
      <p className="mt-1 text-mute">Персональный преподаватель пяти языков</p>

      {step === 0 && (
        <div className="mt-6 space-y-3">
          <h2 className="text-lg font-semibold">Какие языки изучаем?</h2>
          <p className="text-sm text-mute">Можно все пять: у каждого будет свой уровень, программа, словарь и статистика. Добавить или убрать язык можно позже.</p>
          {LANGS.map((l) => (
            <Card key={l} onClick={() => toggle(l)} className={chosen[l] ? 'border-accent ring-1 ring-accent' : ''}>
              <div className="flex items-center gap-3"><LangBadge lang={l} size="lg" /><div className="flex-1"><p className="font-medium">{LANG_META[l].name}</p><p className="text-sm text-mute" dir={LANG_META[l].dir}>{LANG_META[l].native}</p></div><span className="text-xl">{chosen[l] ? '✓' : ''}</span></div>
            </Card>
          ))}
          <Btn className="w-full" disabled={!langs.length} onClick={() => setStep(1)}>Дальше</Btn>
        </div>
      )}

      {step === 1 && (
        <div className="mt-6 space-y-4">
          <h2 className="text-lg font-semibold">Цели по языкам</h2>
          <p className="text-sm text-mute">Самооценка нужна только как стартовая точка адаптивной диагностики — тест сам уточнит уровень.</p>
          {langs.map((l) => {
            const c = chosen[l]!
            return (
              <Card key={l} className="space-y-3">
                <div className="flex items-center gap-2"><LangBadge lang={l} /><span className="font-medium">{LANG_META[l].name}</span></div>
                <Field label="Как оцениваешь свой уровень сейчас?"><Seg value={c.self} onChange={(v) => upd(l, { self: v })} options={CEFR.map((x) => ({ v: x, l: cefrLabel(x) }))} /></Field>
                <Field label="Цель"><Seg value={c.target} onChange={(v) => upd(l, { target: v })} options={CEFR.slice(1).map((x) => ({ v: x, l: cefrLabel(x) }))} /></Field>
                <Field label="Приоритет"><Seg value={String(c.priority) as '1'} onChange={(v) => upd(l, { priority: Number(v) as 1 })} options={['1', '2', '3', '4', '5'].map((x) => ({ v: x as '1', l: x }))} /></Field>
                <Field label="Траектории (можно несколько)"><TrackPicker value={c.tracks} onChange={(v) => upd(l, { tracks: v })} /></Field>
                {LANG_META[l].variants.length > 1 && <Field label="Вариант языка"><select value={c.variant} onChange={(e) => upd(l, { variant: e.target.value })} className="w-full rounded-xl border border-line bg-card px-3 py-2">{LANG_META[l].variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></Field>}
              </Card>
            )
          })}
          <div className="flex gap-2"><Btn variant="ghost" onClick={() => setStep(0)}>Назад</Btn><Btn className="flex-1" onClick={() => setStep(2)}>Дальше</Btn></div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-6 space-y-4">
          <h2 className="text-lg font-semibold">Сколько времени в день?</h2>
          <p className="text-sm text-mute">Планировщик сам распределит время между языками по приоритетам, повторениям и прогрессу. Пропуски не наказываются — план просто перестроится.</p>
          <Seg value={String(minutes)} onChange={(v) => setMinutes(Number(v))} options={['15', '30', '45', '60', '90', '120'].map((x) => ({ v: x, l: `${x} мин` }))} />
          <div className="flex gap-2"><Btn variant="ghost" onClick={() => setStep(1)}>Назад</Btn><Btn className="flex-1" onClick={finish}>Начать</Btn></div>
        </div>
      )}
    </Page>
  )
}

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="block space-y-1"><span className="block text-xs font-medium text-mute">{label}</span>{children}</div>
)

/** Multi-select of learning tracks; at least one stays selected. */
export function TrackPicker({ value, onChange }: { value: Track[]; onChange: (v: Track[]) => void }) {
  const toggle = (t: Track) => {
    const next = value.includes(t) ? value.filter((x) => x !== t) : [...value, t]
    if (next.length) onChange(next)
  }
  return (
    <div className="flex flex-wrap gap-1.5" role="group">
      {TRACKS.map((t) => {
        const on = value.includes(t.v)
        return (
          <button key={t.v} type="button" aria-pressed={on} onClick={() => toggle(t.v)}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? 'border-accent bg-accent text-paper' : 'border-line bg-card text-ink'}`}>
            {on ? '✓ ' : ''}{t.l}
          </button>
        )
      })}
    </div>
  )
}
