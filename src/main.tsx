import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'
import './styles/index.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element not found')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && import.meta.env.VITE_LICENSE_API && 'serviceWorker' in navigator) { navigator.serviceWorker.register('/offline.js').catch(() => console.warn('Offline shell unavailable')) }
