import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { clearAllData } from './utils/clearAllData'

// Check for force reset on app start
if (sessionStorage.getItem('force_reset_all') === 'true') {
  clearAllData()
  sessionStorage.removeItem('force_reset_all')
  // Log only in development
  if (import.meta.env.DEV) {
    console.log('🔄 Force reset executed - all data cleared')
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
