/**
 * CONTROLADOR · NAVEGACIÓN
 * Rutas por hash (#prospects, #clients…), menú lateral colapsable y móvil.
 */
const Nav = (() => {
  const renderers = {};
  let current = null;

  function register(route, renderFn) {
    renderers[route] = renderFn;
  }

  // Solo se permiten las rutas del rol en sesión; cualquier otra lleva al inicio del rol
  function allowed(route) {
    return !!AppConfig.routes[route] && Session.can(route);
  }

  function routeFromHash() {
    const r = window.location.hash.replace('#', '');
    return allowed(r) ? r : Session.home();
  }

  function go(route) {
    if (!allowed(route)) route = Session.home();
    if (window.location.hash !== '#' + route) {
      history.replaceState(null, '', '#' + route);
    }
    show(route);
  }

  function show(route) {
    const changed = current !== route;
    current = route;
    LayoutView.setActiveRoute(route);
    renderCurrent();
    closeMobile();
    if (changed) window.scrollTo({ top: 0 });
  }

  function renderCurrent() {
    const fn = renderers[current];
    if (fn) fn();
    UI.refreshIcons();
  }

  function currentRoute() {
    return current;
  }

  function closeMobile() {
    document.getElementById('app').classList.remove('is-mobile-open');
  }

  function init() {
    LayoutView.renderNav();
    document.querySelectorAll('[data-route]').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        go(a.dataset.route);
      });
    });
    window.addEventListener('hashchange', () => go(routeFromHash()));

    const app = document.getElementById('app');
    if (localStorage.getItem(AppConfig.storagePrefix + 'sidebar_collapsed') === '1') app.classList.add('is-collapsed');
    document.getElementById('sidebarCollapse').addEventListener('click', () => {
      app.classList.toggle('is-collapsed');
      localStorage.setItem(AppConfig.storagePrefix + 'sidebar_collapsed', app.classList.contains('is-collapsed') ? '1' : '0');
      setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', () => app.classList.toggle('is-mobile-open'));
    document.getElementById('sidebarScrim').addEventListener('click', closeMobile);

    go(routeFromHash()); // corrige la URL si la ruta no es de este rol
  }

  return { init, go, register, renderCurrent, currentRoute, allowed };
})();
