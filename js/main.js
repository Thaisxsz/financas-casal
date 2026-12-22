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
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});
    // quando uma versão nova assume, recarrega sozinho (os dados ficam salvos no aparelho)
    const hadCtrl = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtrl || reloaded || document.querySelector('#modal-root .modal')) return; reloaded = true; location.reload(); });
  }
})();
