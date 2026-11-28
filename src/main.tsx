import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Immediately activate updated Service Worker bundles so stale cached screens are refreshed
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
