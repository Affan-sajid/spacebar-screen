import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import TvApp from './tv/TvApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TvApp />
  </StrictMode>,
)
