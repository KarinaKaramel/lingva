import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { AppProvider } from './core/app'
import { requestPersistence } from './core/sync'
import { recalcDiagnosticsOnce } from './learning/diagRecalc'

registerSW({ immediate: true })
requestPersistence().catch(() => {})
recalcDiagnosticsOnce().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </HashRouter>
  </StrictMode>,
)
