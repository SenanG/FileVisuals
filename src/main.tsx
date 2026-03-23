import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { installMockAPI } from './mockAPI'

// Install mock API when running outside Electron (plain Vite dev server / browser preview)
if (!(window as any).corpusAPI) {
  installMockAPI()
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
