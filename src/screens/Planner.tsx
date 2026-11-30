import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { updateProfile, useApp } from '../core/app'
import { getSetting, setSetting } from '../core/db'
import { LANG_META } from '../content/languages'
import { gatherSignal } from '../learning/analytics'
import { planDay, planWeek, type DayPlan } from '../learning/planner'
import { Card, Header, LangBadge, Page, Seg } from '../ui/kit'
import { blockLink } from './Home'

const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

export default function Planner() {
  const { active, setLang } = useApp()
  const nav = useNavigate()
  const minutes = useLiveQuery(() => getSetting('minutesPerDay', 45), [], 45)
  const studyDays = useLiveQuery(() => getSetting<number[]>('studyDays', [0, 1, 2, 3, 4, 5, 6]), [], [0, 1, 2, 3, 4, 5, 6])
  const maxLangs = useLiveQuery(() => getSetting<number>('maxLangsPerDay', 0), [], 0)
  const newPerDay = useLiveQuery(() => getSetting('newPerDay', 15), [], 15)
  const [today, setToday] = useState<DayPlan[]>([])
  const [week, setWeek] = useState<{ date: Date; plans: DayPlan[] }[]>([])

  useEffect(() => {
    (async () => {
      const sig = await Promise.all(active.map(gatherSignal))
      const opt = { minutesPerDay: minutes, maxLangsPerDay: maxLangs || undefined, studyDays }
      setToday(planDay(sig, opt))
      setWeek(planWeek(sig, opt))
    })()
  }, [active.map((p) => p.lang + p.priority + p.updatedAt).join(), minutes, studyDays.join(), maxLangs])

  return (
    <>
      <Header title="Планировщик" back />
      <Page className="space-y-4">
        <Card className="space-y-3">
          <div><p className="mb-1 text-xs text-mute">Минут в день</p><Seg value={String(minutes)} onChange={(v) => setSetting('minutesPerDay', Number(v))} options={['15', '30', '45', '60', '90', '120'].map((x) => ({ v: x, l: x }))} /></div>
          <div><p className="mb-1 text-xs text-mute">Дни занятий</p>
            <div className="flex gap-1">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} onClick={() => setSetting('studyDays', studyDays.includes(d) ? studyDays.filter((x) => x !== d) : [...studyDays, d])} className={`flex-1 rounded-lg py-1.5 text-sm ${studyDays.includes(d) ? 'bg-accent text-paper' : 'bg-line/60 text-mute'}`}>{DAYS[d]}</button>)}</div>
          </div>
          <div><p className="mb-1 text-xs text-mute">Языков в день</p><Seg value={String(maxLangs)} onChange={(v) => setSetting('maxLangsPerDay', Number(v))} options={[{ v: '0', l: 'Авто' }, { v: '1', l: '1' }, { v: '2', l: '2' }, { v: '3', l: '3' }]} /></div>
          <div><p className="mb-1 text-xs text-mute">Новых карточек в день (на язык)</p><Seg value={String(newPerDay)} onChange={(v) => setSetting('newPerDay', Number(v))} options={['5', '10', '15', '25', '40'].map((x) => ({ v: x, l: x }))} /></div>
          <div className="space-y-2"><p className="text-xs text-mute">Приоритеты языков</p>
            {active.map((p) => <div key={p.lang} className="flex items-center gap-2"><LangBadge lang={p.lang} /><span className="w-24 text-sm">{LANG_META[p.lang].name}</span><Seg value={String(p.priority) as '1'} onChange={(v) => updateProfile(p.lang, { priority: Number(v) as 1 })} options={['1', '2', '3', '4', '5'].map((x) => ({ v: x as '1', l: x }))} /></div>)}
          </div>
        </Card>

        <h2 className="font-semibold">Сегодня</h2>
        {today.map((p) => (
          <Card key={p.lang}>
            <div className="mb-1 flex items-center gap-2"><LangBadge lang={p.lang} /><span className="flex-1 font-medium">{LANG_META[p.lang].name}</span><span className="text-sm text-mute">{p.minutes} мин · потребность {p.need}</span></div>
            {!!p.reasons.length && <p className="mb-1 text-xs text-mute">{p.reasons.join(' · ')}</p>}
            {p.blocks.map((b, i) => <button key={i} onClick={() => { setLang(p.lang); nav(blockLink(p.lang, b)) }} className="block w-full py-1 text-left text-sm"><span className="text-mute">{b.minutes} мин</span> — {b.why}</button>)}
          </Card>
        ))}

        <h2 className="font-semibold">Неделя</h2>
        <Card className="!p-0">
          {week.map((d) => (
            <div key={d.date.getTime()} className="flex items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-0">
              <span className="w-20 shrink-0 text-sm">{d.date.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric' })}</span>
              {d.plans.length ? <span className="flex flex-wrap gap-1.5">{d.plans.map((p) => <span key={p.lang} className="flex items-center gap-1 text-xs"><LangBadge lang={p.lang} />{p.minutes}′</span>)}</span> : <span className="text-xs text-mute">отдых</span>}
            </div>
          ))}
        </Card>
        <Card className="space-y-1 text-xs text-mute">
          <p className="text-sm font-medium text-ink">Как строится план</p>
          <p>Для каждого языка считается потребность: приоритет, просроченные повторения, что начинает забываться (FSRS), разрыв до цели, дни без занятий и доля ошибок. Время делится пропорционально, но не больше 2–3 языков в день; близкие языки (английский и немецкий) не ставятся подряд.</p>
          <p>Повторения ограничены дневной нормой: после перерыва долг распределяется на несколько дней, а не обрушивается сразу. Пропуск дня ничем не наказывается — план просто пересчитывается.</p>
          <p>По аналитике подстраивается длина блоков (когда падает точность), выбор упражнений (самый медленный навык) и тренировка ошибок.</p>
        </Card>
      </Page>
    </>
  )
}
