import { StrictMode } from 'react'
import { CookiesProvider } from 'react-cookie'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { leaveInAppBrowser } from './utils/inAppBrowser'
import { captureSignupSource } from './utils/signupSource'

// Remember a ?ref= / UTM arrival before any redirect drops the query string.
captureSignupSource()

// A creator's page opened inside Instagram, Telegram… : try to move it to the
// phone's own browser, where the visitor is signed in (utils/inAppBrowser).
leaveInAppBrowser()

// if (import.meta.env.DEV) {
//   const { worker } = await import('./mocks/browser.ts');
//   worker.start();
// }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CookiesProvider defaultSetOptions={{ path: '/' }}>
      <App />
    </CookiesProvider>
  </StrictMode>
)
