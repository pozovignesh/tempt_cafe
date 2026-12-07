import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { registerSW } from 'virtual:pwa-register';
import './styles/global.scss';
import './styles/pages.scss';
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode>
    <App />
  </React.StrictMode>);
// Offline app shell (vite-plugin-pwa generates the service worker on build).
if (import.meta.env.PROD) {
    void registerSW({ immediate: true });
}
