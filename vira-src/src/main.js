import { start } from './app/router.js';

start().catch((error) => {
  const gate = document.querySelector('#gate');
  if (!gate) return;
  gate.hidden = false;
  gate.textContent = error?.message || 'بارگذاری ویرا کامل نشد.';
});
