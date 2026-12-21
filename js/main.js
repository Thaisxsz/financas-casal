'use strict';
/* Inicialização */
function readInvite() {
  const m = location.hash.match(/casa=([\w-]+)/);
  if (!m) return false;
  LS.set('household', m[1]); history.replaceState(null, '', location.pathname);
  setTimeout(() => toast('Aparelho conectado à nossa casa'), 600);
  return true;
}
window.addEventListener('hashchange', () => { if (readInvite()) { render(); Sync.schedule(50); } });
(function start() {
  readInvite();
  render();
  Sync.schedule(300);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
