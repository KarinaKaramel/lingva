import { useNavigate } from 'react-router-dom'
import { useApp } from '../core/app'
import type { PlanDay } from '../learning/dayPlan'
import { Card, LangBadge } from './kit'
import { LANG_META } from '../content/languages'

/** One day of the plan: items in the order to do them; done items are ticked. */
export function PlanDayCard({ day, title, compact }: { day: PlanDay; title?: string; compact?: boolean }) {
  const nav = useNavigate()
  const { setLang } = useApp()
  const left = day.items.filter((i) => !i.done).reduce((a, i) => a + i.minutes, 0)
  return (
    <Card className="!p-0">
      {title && (
        <div className="flex items-center gap-2 border-b border-line/70 px-4 py-2.5">
          <span className="flex-1 text-sm font-medium">{title}</span>
          <span className="text-xs text-mute">{day.rest ? 'отдых' : left ? `≈ ${left} мин` : 'всё сделано'}</span>
        </div>
      )}
      {day.rest && <p className="px-4 py-3 text-sm text-mute">День отдыха по твоему расписанию.</p>}
      {!day.rest && !day.items.length && <p className="px-4 py-3 text-sm text-mute">Курс пройден — только повторение по желанию.</p>}
      {(['cards', 'course'] as const).map((g) => {
        const list = day.items.filter((i) => (g === 'cards' ? i.kind === 'cards' : i.kind !== 'cards'))
        if (!list.length) return null
        const lessonLang = list.find((i) => i.kind === 'lesson')?.lang
        return (
          <div key={g}>
            <p className="px-4 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-mute">
              {g === 'cards' ? (list.length > 1 ? 'Повторение всех языков' : 'Повторение') : lessonLang ? `Новый урок · ${LANG_META[lessonLang].name}` : 'Повторение уроков'}
            </p>
            {list.map((i) => (
              <button key={i.key} onClick={() => { setLang(i.lang); nav(i.link) }} className={`flex w-full items-center gap-3 border-b border-line/70 px-4 ${compact ? 'py-2' : 'py-3'} text-left last:border-0 ${i.done ? 'opacity-60' : ''}`}>
                <span className="relative"><LangBadge lang={i.lang} />{i.done && <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-good text-[10px] text-white">✓</span>}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block ${compact ? 'text-sm' : 'text-[15px]'} ${i.done ? 'line-through decoration-mute/60' : ''}`}>{i.kind === 'cards' ? LANG_META[i.lang].name : i.title}</span>
                  <span className="block text-xs text-mute">{i.kind === 'cards' ? i.sub.replace(`${LANG_META[i.lang].name} · `, 'карточки · ') : i.sub.replace(`${LANG_META[i.lang].name} · `, '')}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-mute">{i.done ? 'готово' : `${i.minutes} мин`}{!i.done && !compact && <span className="block text-sm text-accent">Начать ›</span>}</span>
              </button>
            ))}
          </div>
        )
      })}
    </Card>
  )
}
