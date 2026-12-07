import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './components/App'
import { todayISO } from './domain/dates'
import { LocalStorageRepository } from './storage/LocalStorageRepository'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App repository={new LocalStorageRepository(window.localStorage)} today={todayISO()} />
  </StrictMode>,
)
