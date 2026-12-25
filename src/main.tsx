import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { SystemErrorBoundary } from './components/SystemErrorBoundary';
import './index.css';

// Block the browser's default right-click menu on the whole page.
document.addEventListener('contextmenu', (e) => e.preventDefault());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SystemErrorBoundary>
      <App />
    </SystemErrorBoundary>
  </StrictMode>,
);
