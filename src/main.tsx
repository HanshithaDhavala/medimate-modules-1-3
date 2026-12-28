import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { defaults, applyPreferences, loadPreferences } from './lib/preferences'
import './styles/index.css'
import './styles/screens.css'
import './styles/dashboard.css'
import './styles/scanner.css'

async function start() {
  // A blocked storage request must never keep the guide from opening.
  let timeout: number | undefined
  const stored = await Promise.race([
    loadPreferences().catch(() => null),
    new Promise<null>(resolve => { timeout = window.setTimeout(() => resolve(null), 1200) }),
  ])
  clearTimeout(timeout)
  const initial = stored ?? defaults
  applyPreferences(initial)
  createRoot(document.getElementById('root')!).render(
    <StrictMode><App initial={initial} storageAvailable={stored !== null} /></StrictMode>,
  )
}

void start()
