/**
 * CONTROLADOR · AYUDAS DE FORMULARIO
 * Formato de moneda mientras se escribe y accesos rápidos de fecha.
 */
const Forms = {
  // Da formato "$ 1.234.567" a un campo de dinero conservando la posición del cursor al final
  moneyInput(input) {
    const n = Utils.parseMoney(input.value);
    input.value = n > 0 ? Utils.formatMoney(n) : '';
  },

  quickDate(inputId, offsetDays) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.value = Utils.todayISO(offsetDays);
    input.dispatchEvent(new Event('change', { bubbles: true }));
  },

  value(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }
};
