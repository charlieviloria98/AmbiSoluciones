/**
 * AMBISOLUCIONES CRM · BUS DE EVENTOS
 * Comunicación desacoplada entre modelos, vistas y controladores.
 * Los modelos emiten "<colección>:changed" y los controladores repintan.
 */
const EventBus = (() => {
  const listeners = new Map();

  function on(event, handler) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(handler);
    return () => off(event, handler);
  }

  function off(event, handler) {
    const set = listeners.get(event);
    if (set) set.delete(handler);
  }

  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set) return;
    [...set].forEach(handler => {
      try {
        handler(payload);
      } catch (err) {
        console.error(`Error en el oyente de "${event}":`, err);
      }
    });
  }

  return { on, off, emit };
})();
