import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import AcademicWork from './AcademicWork.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AcademicWork />
  </StrictMode>,
)
