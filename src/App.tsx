import { lazy, Suspense, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from './core/app'
import { db, getSetting } from './core/db'
import { consentBus, resolveConsent } from './ai/client'
import { setUiLang, t } from './core/i18n'
import { Btn, Sheet } from './ui/kit'
import Home from './screens/Home'
import Onboarding from './screens/Onboarding'
const Languages = lazy(() => import('./screens/Languages'))
const Program = lazy(() => import('./screens/Program'))
const Course = lazy(() => import('./screens/Course'))
const CourseReview = lazy(() => import('./screens/Course').then((m) => ({ default: m.CourseReview })))
const CoursePlayer = lazy(() => import('./screens/CoursePlayer'))
const TopicPage = lazy(() => import('./screens/TopicPage'))
const LessonPlayer = lazy(() => import('./screens/LessonPlayer'))
const Grammar = lazy(() => import('./screens/Grammar'))
const Dictionary = lazy(() => import('./screens/Dictionary'))
const Review = lazy(() => import('./screens/Review'))
const Reading = lazy(() => import('./screens/Reading'))
const Speaking = lazy(() => import('./screens/Speaking'))
const Writing = lazy(() => import('./screens/Writing'))
const Tutor = lazy(() => import('./screens/Tutor'))
const Mistakes = lazy(() => import('./screens/Mistakes'))
const Tests = lazy(() => import('./screens/Tests'))
const Diagnostic = lazy(() => import('./screens/Diagnostic'))
const Cheatsheets = lazy(() => import('./screens/Cheatsheets'))
const Resources = lazy(() => import('./screens/Resources'))
const Compare = lazy(() => import('./screens/Compare'))
const Analytics = lazy(() => import('./screens/Analytics'))
const Planner = lazy(() => import('./screens/Planner'))
const Songs = lazy(() => import('./screens/Songs'))
const Intensive = lazy(() => import('./screens/Intensive'))
const Settings = lazy(() => import('./screens/Settings'))
const More = lazy(() => import('./screens/More'))

function useTheme() {
  const theme = useLiveQuery(() => getSetting('theme', 'system'), [], 'system')
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

function ConsentDialog() {
  const [open, setOpen] = useState(false)
  useEffect(() => { const l = () => setOpen(true); consentBus.listeners.add(l); return () => { consentBus.listeners.delete(l) } }, [])
  const close = (ok: boolean) => { setOpen(false); resolveConsent(ok) }
  return (
    <Sheet open={open} onClose={() => close(false)} title="Что уходит во внешний AI-сервис">
      <div className="space-y-2 text-sm">
        <p>Для AI-функций (тьютор, проверка открытых ответов, письмо, голосовой разбор, карточки слов, генерация уроков) приложение отправляет через твой Cloudflare Worker в Google Gemini:</p>
        <ul className="list-disc pl-5">
          <li>текст задания и твой ответ / реплики / текст;</li>
          <li>краткий контекст: язык, оценку уровня, до 8 типичных ошибок;</li>
          <li>для голосовых функций — запись голоса (не сохраняется на устройстве без разрешения).</li>
        </ul>
        <p>Имя, e-mail, вся статистика и словарь целиком не отправляются. На бесплатном уровне Gemini Google может использовать запросы для улучшения моделей; на платном — нет.</p>
        <div className="flex gap-2 pt-2"><Btn onClick={() => close(true)}>Разрешить</Btn><Btn variant="ghost" onClick={() => close(false)}>Не сейчас</Btn></div>
      </div>
    </Sheet>
  )
}

const NAV = [
  { to: '/', label: 'Главная', icon: '◐' },
  { to: '/course', label: 'Учёба', icon: '▤' },
  { to: '/review', label: 'Повторение', icon: '↻' },
  { to: '/dictionary', label: 'Словарь', icon: 'Аа' },
  { to: '/more', label: 'Ещё', icon: '⋯' },
]

function BottomNav() {
  const { pathname } = useLocation()
  if (/^\/(lesson|diagnostic|onboarding|exam|course\/)/.test(pathname)) return null
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-accent' : 'text-mute'}`}>
            <span className="text-lg leading-none">{n.icon}</span>{t(n.label)}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export default function App() {
  useTheme()
  const { ready, profiles } = useApp()
  const uiLang = useLiveQuery(() => db.settings.get('uiLang'), [])
  setUiLang((uiLang?.value as 'ru' | 'uk') ?? 'ru')
  if (!ready) return null
  const needsOnboarding = profiles.length === 0
  return (
    <>
      <Suspense fallback={<div className="p-6 text-sm text-mute">Загрузка…</div>}>
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        {needsOnboarding ? <Route path="*" element={<Navigate to="/onboarding" replace />} /> : <>
        <Route path="/" element={<Home />} />
        <Route path="/languages" element={<Languages />} />
        <Route path="/program" element={<Program />} />
        <Route path="/course" element={<Course />} />
        <Route path="/course/:id" element={<CoursePlayer />} />
        <Route path="/course-review/:lang/:range" element={<CourseReview />} />
        <Route path="/course-review/:lang/:level/:range" element={<CourseReview />} />
        <Route path="/topic/:id" element={<TopicPage />} />
        <Route path="/lesson/:id" element={<LessonPlayer />} />
        <Route path="/grammar" element={<Grammar />} />
        <Route path="/dictionary" element={<Dictionary />} />
        <Route path="/review" element={<Review />} />
        <Route path="/reading" element={<Reading />} />
        <Route path="/speaking" element={<Speaking />} />
        <Route path="/writing" element={<Writing />} />
        <Route path="/tutor" element={<Tutor />} />
        <Route path="/mistakes" element={<Mistakes />} />
        <Route path="/tests" element={<Tests />} />
        <Route path="/diagnostic/:lang" element={<Diagnostic />} />
        <Route path="/cheatsheets" element={<Cheatsheets />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/songs" element={<Songs />} />
        <Route path="/intensive" element={<Intensive />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/more" element={<More />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        </>}
      </Routes>
      </Suspense>
      <BottomNav />
      <ConsentDialog />
    </>
  )
}
