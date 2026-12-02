import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './shell/shell.css'
import App from './App.tsx'
import { aplicarTema, temaDelSistema, temaGuardado } from './tema'

// Antes de dibujar, para que no parpadee con el tema equivocado.
aplicarTema(temaGuardado() ?? temaDelSistema(), false)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
