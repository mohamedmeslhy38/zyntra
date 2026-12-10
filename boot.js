/* ENGMS boot: service worker registration */
(function () {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      try { reg.update(); } catch (e) {}
    }).catch(function () {});
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloaded) return;
      reloaded = true;
      if (!sessionStorage.getItem('zyntra-sw-reload')) {
        sessionStorage.setItem('zyntra-sw-reload', '1');
        location.reload();
      }
    });
  });
})();
