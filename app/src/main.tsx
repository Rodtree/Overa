import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { aplicarTema, temaGuardado } from './tema'

// Antes de dibujar, para que no parpadee con el tema equivocado.
const guardado = temaGuardado()
if (guardado) aplicarTema(guardado, false)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
