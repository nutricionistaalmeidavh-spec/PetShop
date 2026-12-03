/// <reference types="vite/client" />
import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import '@fontsource-variable/nunito';
import './styles.css';

const Laboratorio = import.meta.env.DEV ? lazy(() => import('./DesignLab.tsx')) : null;

const root = document.getElementById('root');
if (!root) throw new Error('Elemento raiz do aplicativo não encontrado.');
createRoot(root).render(
  <StrictMode>
    {Laboratorio && new URLSearchParams(location.search).has('design-system') ? (
      <Suspense fallback={<p>Carregando componentes…</p>}>
        <Laboratorio />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>
);

if (location.protocol === 'https:' && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/sw.js').catch(console.error);
