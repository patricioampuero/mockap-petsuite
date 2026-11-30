import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ChatDock } from './modules/chat/chat'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import 'leaflet/dist/leaflet.css'
import './styles/styles.css'
import './styles/design.css'
import './styles/design-pages.css'
import './styles/design-polish.css'
import './styles/design-suite.css'
import './styles/feedback.css'
import './styles/accessibility.css'
import './styles/design-pro.css'

createRoot(document.getElementById('root')!).render(
  // Las ventanas flotantes del chat van junto a la app, así siguen abiertas al cambiar de vista.
  <StrictMode><App /><ChatDock /></StrictMode>,
)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`))
}
