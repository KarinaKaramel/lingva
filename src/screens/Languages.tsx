import { useNavigate } from 'react-router-dom'
import { createProfile, updateProfile, useApp } from '../core/app'
import { profileTracks, type CorrectionMode } from '../core/db'
import { CEFR, LANGS, cefrLabel, SKILL_LABEL, type Cefr, type Skill } from '../core/types'
import { LANG_META } from '../content/languages'
import { Btn, Card, Header, LangBadge, Page, Pill, Seg } from '../ui/kit'
import { Field, TrackPicker } from './Onboarding'

export const CORRECTION: { v: CorrectionMode; l: string }[] = [
  { v: 'immediate', l: 'Сразу после ошибки' }, { v: 'afterTurn', l: 'После реплики' }, { v: 'afterTalk', l: 'После разговора' },
  { v: 'criticalOnly', l: 'Только критические' }, { v: 'none', l: 'Без исправлений' },
]

export default function Languages() {
  const { profiles } = useApp()
  const nav = useNavigate()
  const missing = LANGS.filter((l) => !profiles.some((p) => p.lang === l))
  return (
    <>
      <Header title="Мои языки" back="/" />
      <Page className="space-y-4">
        {profiles.map((p) => (
          <Card key={p.lang} className={`space-y-3 ${p.active ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-2">
              <LangBadge lang={p.lang} size="lg" />
              <div className="flex-1"><p className="font-medium">{LANG_META[p.lang].name}</p><p className="text-sm text-mute">{p.overall ? `Уровень ${cefrLabel(p.overall)} · ${p.levelSource === 'self' ? 'указан тобой' : 'по диагностике'}` : 'Уровень не определён'} · цель {cefrLabel(p.target)}</p></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.active} onChange={(e) => updateProfile(p.lang, { active: e.target.checked })} /> изучаю</label>
            </div>
            {p.active && <>
              {!!Object.keys(p.skills).length && (
                <div className="flex flex-wrap gap-1.5">
                  {(Object.entries(p.skills) as [Skill, { level: Cefr; tested: boolean; confidence: number }][]).map(([k, v]) => <Pill key={k} tone={v.tested ? 'accent' : 'mute'}>{SKILL_LABEL[k]}: {cefrLabel(v.level)}{v.tested ? '' : ' (оценка)'}</Pill>)}
                </div>
              )}
              <Field label="Мой уровень сейчас"><Seg value={(p.overall ?? '') as Cefr} onChange={(v) => updateProfile(p.lang, { overall: v, selfLevel: v, levelSource: 'self' })} options={CEFR.map((x) => ({ v: x, l: cefrLabel(x) }))} /></Field>
              <p className="-mt-2 text-xs text-mute">Программа начинается с этого уровня. Диагностика уточнит его по каждому навыку и заменит этот выбор.</p>
              <Field label="Приоритет"><Seg value={String(p.priority) as '1'} onChange={(v) => updateProfile(p.lang, { priority: Number(v) as 1 })} options={['1', '2', '3', '4', '5'].map((x) => ({ v: x as '1', l: x }))} /></Field>
              <Field label="Цель"><Seg value={p.target} onChange={(v) => updateProfile(p.lang, { target: v })} options={CEFR.slice(1).map((x) => ({ v: x, l: cefrLabel(x) }))} /></Field>
              <Field label="Траектории (можно несколько)"><TrackPicker value={profileTracks(p)} onChange={(v) => updateProfile(p.lang, { tracks: v, track: v[0] })} /></Field>
              {LANG_META[p.lang].variants.length > 1 && <Field label="Вариант языка"><select value={p.variant} onChange={(e) => updateProfile(p.lang, { variant: e.target.value })} className="w-full rounded-xl border border-line bg-card px-3 py-2">{LANG_META[p.lang].variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></Field>}
              <Field label="Исправления тьютора"><select value={p.correction} onChange={(e) => updateProfile(p.lang, { correction: e.target.value as CorrectionMode })} className="w-full rounded-xl border border-line bg-card px-3 py-2">{CORRECTION.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}</select></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!p.immersion} onChange={(e) => updateProfile(p.lang, { immersion: e.target.checked })} /> Погружение: тьютор общается только на изучаемом языке</label>
              {p.lang === 'ar' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.translit ?? true} onChange={(e) => updateProfile(p.lang, { translit: e.target.checked })} /> Показывать транслитерацию</label>}
              <div className="flex gap-2"><Btn variant="soft" onClick={() => nav(`/diagnostic/${p.lang}`)}>Диагностика</Btn><Btn variant="ghost" onClick={() => nav('/analytics')}>Аналитика</Btn></div>
            </>}
          </Card>
        ))}
        {!!missing.length && (
          <Card className="space-y-2">
            <p className="font-medium">Добавить язык</p>
            <div className="flex flex-wrap gap-2">{missing.map((l) => <Btn key={l} variant="ghost" onClick={() => createProfile(l)}><LangBadge lang={l} /> {LANG_META[l].name}</Btn>)}</div>
          </Card>
        )}
      </Page>
    </>
  )
}
