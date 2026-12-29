import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { applyLanguage } from '@/i18n'
import useLanguageStore from '@/stores/useLanguageStore'
import App from './App'

// Before the first render, so the chosen language does not flash in as English first
applyLanguage(useLanguageStore.getState().language).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
