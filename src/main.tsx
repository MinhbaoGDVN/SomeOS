import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { SystemErrorBoundary } from './components/SystemErrorBoundary';
import './index.css';

// Chặn menu chuột phải mặc định của trình duyệt trên toàn bộ trang.
document.addEventListener('contextmenu', (e) => e.preventDefault());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SystemErrorBoundary>
      <App />
    </SystemErrorBoundary>
  </StrictMode>,
);
