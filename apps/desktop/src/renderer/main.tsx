import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento raiz do aplicativo não encontrado.');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if (location.protocol === 'https:' && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/sw.js').catch(console.error);
