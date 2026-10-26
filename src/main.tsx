import React from 'react';
import ReactDOM from 'react-dom/client';
// Shared styles load first; each screen's techo-*.css is imported by its own component so later rules win over these.
import './App.css';
import './techo.css';
import App from './App';
import { readResultLink } from './resultLink';
import { SharedResultApp } from './SharedResult';

// A result link (#r=…) wins over a question link in the same address; it is read once, so in-page anchors later do not switch pages.
const sharedResult = readResultLink(window.location.hash);
const QuestionPreview = import.meta.env.DEV && window.location.pathname === '/dev/questions'
  ? React.lazy(() => new URLSearchParams(window.location.search).get('prototype') === '1' ? import('./InteractionPrototype') : import('./QuestionPreview')) : undefined;
// Pasting another result link into the same tab, or leaving one by its fragment, changes only the hash; start over from the new address.
window.addEventListener('hashchange', () => { if (sharedResult || window.location.hash.startsWith('#r=')) window.location.reload(); });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {QuestionPreview ? <React.Suspense fallback={<p>載入題目中…</p>}><QuestionPreview /></React.Suspense> : sharedResult ? <SharedResultApp outcome={sharedResult} /> : <App />}
  </React.StrictMode>,
);
