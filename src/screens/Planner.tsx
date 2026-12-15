import { useLiveQuery } from 'dexie-react-hooks'
import { updateProfile, useApp } from '../core/app'
import { getSetting, setSetting } from '../core/db'
import { LANG_META } from '../content/languages'
import { useDayPlan } from '../learning/useDayPlan'
import { effectiveNewPerDay } from '../learning/srs'
import { Card, Header, LangBadge, Page, Seg } from '../ui/kit'
import { PlanDayCard } from '../ui/PlanDayCard'

const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

function dayTitle(d: Date, i: number) {
  const s = d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
  return (i === 0 ? 'Сегодня, ' : i === 1 ? 'Завтра, ' : '') + (i < 2 ? s.replace(/^[^,]+, /, '') : s.charAt(0).toUpperCase() + s.slice(1))
}

export default function Planner() {
  const { active } = useApp()
  const minutes = useLiveQuery(() => getSetting('minutesPerDay', 45), [], 45)
  const studyDays = useLiveQuery(() => getSetting<number[]>('studyDays', [0, 1, 2, 3, 4, 5, 6]), [], [0, 1, 2, 3, 4, 5, 6])
  const newPerDay = useLiveQuery(() => getSetting('newPerDay', 15), [], 15)
  const plan = useDayPlan(14)
  const effNew = effectiveNewPerDay(newPerDay, minutes, active.length)

  return (
    <>
      <Header title="План по дням" back />
      <Page className="space-y-4">
        <Card className="space-y-3">
          <div><p className="mb-1 text-xs text-mute">Минут в день</p><Seg value={String(minutes)} onChange={(v) => setSetting('minutesPerDay', Number(v))} options={['30', '45', '60', '90', '120'].map((x) => ({ v: x, l: x }))} /></div>
          <div><p className="mb-1 text-xs text-mute">Дни занятий</p>
            <div className="flex gap-1">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} onClick={() => setSetting('studyDays', studyDays.includes(d) ? studyDays.filter((x) => x !== d) : [...studyDays, d])} className={`flex-1 rounded-lg py-1.5 text-sm ${studyDays.includes(d) ? 'bg-accent text-paper' : 'bg-line/60 text-mute'}`}>{DAYS[d]}</button>)}</div>
          </div>
          <div><p className="mb-1 text-xs text-mute">Новых карточек в день на язык, не больше</p><Seg value={String(newPerDay)} onChange={(v) => setSetting('newPerDay', Number(v))} options={['5', '10', '15', '25'].map((x) => ({ v: x, l: x }))} />
            {effNew < newPerDay && <p className="mt-1 text-xs text-mute">При {minutes} мин в день и {active.length} яз. помещается {effNew} новых в день на язык — столько и будет, чтобы хватало времени на уроки.</p>}
          </div>
          <div className="space-y-2"><p className="text-xs text-mute">Приоритет языка — чем выше, тем чаще его уроки</p>
            {active.map((p) => <div key={p.lang} className="flex items-center gap-2"><LangBadge lang={p.lang} /><span className="w-24 text-sm">{LANG_META[p.lang].name}</span><Seg value={String(p.priority) as '1'} onChange={(v) => updateProfile(p.lang, { priority: Number(v) as 1 })} options={['1', '2', '3', '4', '5'].map((x) => ({ v: x as '1', l: x }))} /></div>)}
          </div>
        </Card>

        {!plan && <p className="text-sm text-mute">Считаю план…</p>}
        {plan?.map((d, i) => <PlanDayCard key={d.date.getTime()} day={d} title={dayTitle(d.date, i)} compact={i > 1} />)}

        <Card className="space-y-1 text-xs text-mute">
          <p className="text-sm font-medium text-ink">Как строится план</p>
          <p>Уроки идут строго по порядку курса. После каждых трёх уроков — повторение этих уроков.</p>
          <p>Урок длиннее твоего времени на день делится на части по разделам; части идут в соседние дни, чтобы урок не растягивался.</p>
          <p>Каждый день — повторение всех языков и новый урок одного языка. Языки чередуются урок за уроком: следующим берётся язык, который дольше ждал (с учётом приоритета). Начатый урок продолжается первым. Английский и немецкий не ставятся друг за другом.</p>
          <p>Каждый день начинается с карточек: те, у которых подошёл срок (FSRS), и немного новых. Новых ровно столько, чтобы на карточки уходило около трети времени.</p>
          <p>Пропустила день — ничего не копится: план каждый раз пересчитывается от того, что реально пройдено.</p>
        </Card>
      </Page>
    </>
  )
}
