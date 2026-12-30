import '@fontsource-variable/rokkitt';
import '@fontsource-variable/figtree';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
  // Pede ao navegador para não apagar o placar e o histórico quando faltar espaço.
  void navigator.storage?.persist?.().catch(() => {});
}
