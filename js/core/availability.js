/**
 * AMBISOLUCIONES CRM · DISPONIBILIDAD Y HORARIOS
 * Cálculos puros de franjas horarias: disponibilidad de clientes y técnicos,
 * espacios ocupados por citas y búsqueda de huecos libres para una visita.
 * Las horas se manejan como minutos desde la medianoche.
 */
const Availability = (() => {
  const DEFAULT_DURATION = 60;

  function toMinutes(time) {
    const t = Utils.to24h(time) || String(time || '');
    const m = /^(\d{1,2}):(\d{2})/.exec(t);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  function fromMinutes(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // Disponibilidad con valores por defecto: { days: [1..6], start: '07:00', end: '17:00' }
  function normalize(av) {
    const def = AppConfig.defaultAvailability;
    const days = av && Array.isArray(av.days) ? av.days.map(Number).filter(d => d >= 0 && d <= 6) : def.days;
    const start = av && toMinutes(av.start) !== null ? Utils.to24h(av.start) || av.start : def.start;
    const end = av && toMinutes(av.end) !== null ? Utils.to24h(av.end) || av.end : def.end;
    return { days, start, end, notes: (av && av.notes) || '' };
  }

  function describe(av) {
    const a = normalize(av);
    if (!a.days.length) return 'Sin días disponibles';
    const names = [...a.days].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map(d => AppConfig.weekDays[d]);
    return `${names.join(', ')} · ${Utils.formatTime12h(a.start)} – ${Utils.formatTime12h(a.end)}`;
  }

  // Franja (inicio/fin en minutos) de una cita, orden o evento
  function interval(item) {
    const start = toMinutes(item.start || item.time);
    if (start === null) return null;
    let end = toMinutes(item.end);
    if (end === null || end <= start) end = start + (Number(item.durationMin) || DEFAULT_DURATION);
    return { start, end };
  }

  function overlaps(a, b) {
    return a.start < b.end && b.start < a.end;
  }

  // Ventana del día para una disponibilidad (null si ese día no trabaja)
  function windowFor(av, isoDate) {
    const a = normalize(av);
    const d = Utils.parseISODate(isoDate);
    if (!d || !a.days.includes(d.getDay())) return null;
    const start = toMinutes(a.start);
    const end = toMinutes(a.end);
    return end > start ? { start, end } : null;
  }

  function intersect(a, b) {
    if (!a || !b) return null;
    const start = Math.max(a.start, b.start);
    const end = Math.min(a.end, b.end);
    return end > start ? { start, end } : null;
  }

  /**
   * Espacios ocupados de una persona en una fecha: citas de agenda con ese técnico,
   * órdenes de servicio activas (sin duplicar las que comparten cita) y reuniones internas
   * en las que participa.
   */
  function busyFor(technicianId, isoDate, { ignoreAppointmentId = null, ignoreWorkOrderId = null, ignoreMeetingId = null } = {}) {
    const busy = [];
    const seenApts = new Set();
    WorkOrderModel.filter(w => w.technicianId === technicianId && w.date === isoDate && w.status !== 'cancelada' && w.id !== ignoreWorkOrderId)
      .forEach(w => {
        if (w.appointmentId) seenApts.add(w.appointmentId);
        const iv = interval(w);
        if (iv) busy.push({ ...iv, label: w.company, ref: w.id });
      });
    AppointmentModel.filter(a => a.technicianId === technicianId && a.date === isoDate && a.id !== ignoreAppointmentId && !seenApts.has(a.id))
      .forEach(a => {
        const iv = interval(a);
        if (iv) busy.push({ ...iv, label: a.company, ref: a.id });
      });
    MeetingModel.filter(m => m.date === isoDate && m.id !== ignoreMeetingId && Array.isArray(m.participants) && m.participants.includes(technicianId))
      .forEach(m => {
        const iv = interval(m);
        if (iv) busy.push({ ...iv, label: `Reunión: ${m.title}`, ref: m.id });
      });
    return busy.sort((x, y) => x.start - y.start);
  }

  // Huecos libres de al menos "duration" minutos dentro de una ventana, en pasos de 30 min
  function freeSlots(win, busy, duration, step = 30) {
    if (!win) return [];
    const slots = [];
    for (let t = win.start; t + duration <= win.end; t += step) {
      const cand = { start: t, end: t + duration };
      if (!busy.some(b => overlaps(b, cand))) slots.push(cand);
    }
    return slots;
  }

  /**
   * Revisa si un técnico puede atender una franja.
   * @returns {{ok:boolean, reasons:string[]}}
   */
  function check(technicianId, isoDate, startTime, duration, { clientAvailability = null, ignoreAppointmentId = null, ignoreWorkOrderId = null } = {}) {
    const reasons = [];
    const start = toMinutes(startTime);
    if (!technicianId || start === null || !isoDate) return { ok: false, reasons: ['Completa técnico, fecha y hora.'] };
    const cand = { start, end: start + duration };
    const techWin = windowFor(UserModel.availabilityOf(technicianId), isoDate);
    if (!techWin) reasons.push('El técnico no trabaja ese día.');
    else if (cand.start < techWin.start || cand.end > techWin.end) reasons.push(`Fuera del horario del técnico (${fromMinutes(techWin.start)}–${fromMinutes(techWin.end)}).`);
    if (clientAvailability) {
      const cliWin = windowFor(clientAvailability, isoDate);
      if (!cliWin) reasons.push('El cliente no tiene disponibilidad ese día.');
      else if (cand.start < cliWin.start || cand.end > cliWin.end) reasons.push(`Fuera del horario del cliente (${fromMinutes(cliWin.start)}–${fromMinutes(cliWin.end)}).`);
    }
    const clash = busyFor(technicianId, isoDate, { ignoreAppointmentId, ignoreWorkOrderId }).find(b => overlaps(b, cand));
    if (clash) reasons.push(`Cruce con otra actividad (${clash.label}, ${fromMinutes(clash.start)}–${fromMinutes(clash.end)}).`);
    return { ok: reasons.length === 0, reasons };
  }

  /**
   * Sugerencias de asignación: para cada técnico activo, los primeros huecos que
   * coinciden con la disponibilidad del cliente y del técnico.
   * @returns {Array<{tech:object, slots:Array<{date,start,end}>, load:number}>}
   */
  function suggest({ clientAvailability, duration = DEFAULT_DURATION, fromDate = Utils.todayISO(), days = 14, perTech = 4 }) {
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const today = Utils.todayISO();
    return UserModel.technicians().map(tech => {
      const slots = [];
      let load = 0;
      const base = Utils.parseISODate(fromDate) || new Date();
      for (let i = 0; i < days && slots.length < perTech; i++) {
        const d = new Date(base);
        d.setDate(d.getDate() + i);
        const iso = Utils.toISODate(d);
        const busy = busyFor(tech.id, iso);
        if (i < 7) load += busy.length;
        let win = intersect(windowFor(tech.availability, iso), windowFor(clientAvailability, iso));
        if (win && iso === today) win = intersect(win, { start: Math.ceil((nowMin + 30) / 30) * 30, end: 24 * 60 });
        const free = freeSlots(win, busy, duration);
        // Se ofrecen como máximo dos horarios por día para mostrar más variedad de fechas
        free.slice(0, 2).forEach(s => { if (slots.length < perTech) slots.push({ date: iso, start: fromMinutes(s.start), end: fromMinutes(s.end) }); });
      }
      return { tech, slots, load };
    }).sort((a, b) => {
      if (!a.slots.length !== !b.slots.length) return a.slots.length ? -1 : 1;
      const first = (a.slots[0] ? a.slots[0].date + a.slots[0].start : '~').localeCompare(b.slots[0] ? b.slots[0].date + b.slots[0].start : '~');
      return first !== 0 ? first : a.load - b.load;
    });
  }

  return { DEFAULT_DURATION, toMinutes, fromMinutes, normalize, describe, interval, overlaps, windowFor, intersect, busyFor, freeSlots, check, suggest };
})();
