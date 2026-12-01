import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './App.js'
import { rendererI18n } from './i18n/renderer-i18n.js'
import './styles/app.css'

const container = document.getElementById('root')

if (container) {
  createRoot(container).render(
    <StrictMode>
      <I18nextProvider i18n={rendererI18n}>
        <App />
      </I18nextProvider>
    </StrictMode>
  )
}
