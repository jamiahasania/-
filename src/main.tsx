import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for offline usage & installability
if (typeof window !== 'undefined') {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // App assets are cached for offline use
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
