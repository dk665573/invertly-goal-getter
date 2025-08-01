
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';

// Initialize Google Auth for web
try {
  GoogleAuth.initialize({
    clientId: 'YOUR_GOOGLE_CLIENT_ID_HERE',
    scopes: ['profile', 'email'],
    grantOfflineAccess: true,
  });
} catch (error) {
  console.log('Google Auth initialization failed or not needed:', error);
}

// Register service worker for PWA functionality
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('SW registered: ', registration);
      })
      .catch((registrationError) => {
        console.log('SW registration failed: ', registrationError);
      });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
