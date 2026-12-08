import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import './styles.css'
import './offline-fallback.css'
import { initOfflineFallback } from './utils/offlineFallback'

// Initialize Dual-Mode Online / Offline Fallback controller (local SVG icons & broken <img> placeholder)
initOfflineFallback()

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
