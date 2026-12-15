import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { AppProvider } from './core/app'
import { requestPersistence } from './core/sync'
import { applySelfLevel, creditPassedCourseLessons, recalcDiagnosticsOnce } from './learning/diagRecalc'
import { resumeQueue } from './learning/lessonQueue'

registerSW({ immediate: true })
requestPersistence().catch(() => {})
recalcDiagnosticsOnce().then(applySelfLevel).then(creditPassedCourseLessons).then(() => import('./ui/words').then((m) => m.dedupeDictionary())).catch(() => {})
resumeQueue().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </HashRouter>
  </StrictMode>,
)
