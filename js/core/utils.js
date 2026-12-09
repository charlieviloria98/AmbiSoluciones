/**
 * AMBISOLUCIONES CRM · UTILIDADES
 * Funciones puras reutilizables: texto, moneda, fechas, identificadores.
 */
const Utils = (() => {
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  // ---------- Texto ----------
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normalize(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim();
  }

  function matches(query, ...fields) {
    const q = normalize(query);
    if (!q) return true;
    return fields.some(f => normalize(Array.isArray(f) ? f.join(' ') : f).includes(q));
  }

  function initials(name) {
    const words = String(name || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '··';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  // Tono de color estable para el avatar de una empresa
  function toneFor(text) {
    let h = 0;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return (h % 6) + 1;
  }

  function capitalize(text) {
    const s = String(text || '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function slugify(text) {
    return normalize(text).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
  }

  function safeFileName(text) {
    return normalize(text).replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'Documento';
  }

  // ---------- Contacto ----------
  function cleanPhone(phone) {
    return String(phone || '').replace(/[^\d]/g, '');
  }

  function whatsappUrl(phone) {
    const digits = cleanPhone(phone);
    if (!digits) return '';
    return `https://wa.me/${digits.length === 10 ? '57' + digits : digits}`;
  }

  // ---------- Moneda ----------
  function parseMoney(value) {
    if (typeof value === 'number') return isNaN(value) ? 0 : Math.round(value);
    const digits = String(value || '').replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatMoney(value, { suffix = false } = {}) {
    const n = parseMoney(value);
    return '$ ' + n.toLocaleString('es-CO') + (suffix ? ' COP' : '');
  }

  // Formato compacto para KPIs: $ 12,4 M
  function formatMoneyShort(value) {
    const n = parseMoney(value);
    if (n >= 1e9) return '$ ' + (n / 1e9).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' MM';
    if (n >= 1e6) return '$ ' + (n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M';
    if (n >= 1e3) return '$ ' + (n / 1e3).toLocaleString('es-CO', { maximumFractionDigits: 0 }) + ' mil';
    return '$ ' + n.toLocaleString('es-CO');
  }

  // ---------- Fechas ----------
  function pad(n) { return String(n).padStart(2, '0'); }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function todayISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return toISODate(d);
  }

  function parseISODate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function daysFromToday(iso) {
    const d = parseISODate(iso);
    if (!d) return null;
    const t = parseISODate(todayISO());
    return Math.round((d - t) / 86400000);
  }

  // "09:30" o "09:30 AM" → "09:30 AM"
  function formatTime12h(time) {
    const s = String(time || '').trim();
    if (!s) return '';
    if (/am|pm/i.test(s)) return s.toUpperCase().replace(/\s+/g, ' ');
    const [hRaw, m = '00'] = s.split(':');
    const h = parseInt(hRaw, 10);
    if (isNaN(h)) return s;
    return `${pad(h % 12 || 12)}:${pad(parseInt(m, 10) || 0)} ${h >= 12 ? 'PM' : 'AM'}`;
  }

  // "09:30 PM" → "21:30" (para inputs type=time)
  function to24h(time) {
    const s = String(time || '').trim();
    const m = /(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(s);
    if (!m) return '';
    let h = parseInt(m[1], 10);
    const ap = (m[3] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return `${pad(h)}:${m[2]}`;
  }

  function formatDateLong(iso) {
    const d = parseISODate(iso);
    if (!d) return 'Fecha por confirmar';
    return `${capitalize(DAYS[d.getDay()])} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
  }

  function formatDateShort(iso) {
    const d = parseISODate(iso);
    if (!d) return 'Sin fecha';
    return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`.replace(/^./, c => c.toUpperCase());
  }

  function relativeDayLabel(iso) {
    const diff = daysFromToday(iso);
    if (diff === null) return 'Sin fecha';
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Mañana';
    if (diff === -1) return 'Ayer';
    if (diff < 0) return `Hace ${-diff} días`;
    if (diff < 7) return `En ${diff} días`;
    return formatDateShort(iso);
  }

  function dayParts(iso) {
    const d = parseISODate(iso);
    if (!d) return { day: '--', month: '---' };
    return { day: d.getDate(), month: MONTHS_SHORT[d.getMonth()] };
  }

  function formatTimestamp(isoTimestamp) {
    const d = isoTimestamp ? new Date(isoTimestamp) : new Date();
    if (isNaN(d)) return '';
    return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatTodayLong() {
    const d = new Date();
    return `${capitalize(DAYS[d.getDay()])}, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }

  // ---------- Identificadores ----------
  function uid(prefix) {
    const time = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `${prefix}-${time}${rand}`;
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  // ---------- Servicios ----------
  // Lista de servicios de un registro (acepta el arreglo o el texto "A • B")
  function servicesOf(entity) {
    if (!entity) return [];
    if (Array.isArray(entity.services) && entity.services.length > 0) return entity.services.filter(Boolean);
    if (entity.service && entity.service !== 'Por definir') {
      return String(entity.service).split('•').map(s => s.trim()).filter(Boolean);
    }
    return [];
  }

  // Solo acepta imágenes incrustadas (data:image/…;base64) para fotos y firmas:
  // evita que un valor manipulado inyecte atributos o URLs en el HTML.
  function safeDataImage(url) {
    const s = String(url || '');
    return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';
  }

  // Tamaño de archivo legible: 512 B, 84 KB, 1,2 MB
  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }

  // ---------- Varios ----------
  function debounce(fn, wait = 160) {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Exporta filas a CSV compatible con Excel (separador ; y BOM UTF-8)
  function exportCsv(filename, columns, rows) {
    const cell = v => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [columns.map(c => cell(c.label)).join(';')];
    rows.forEach(r => lines.push(columns.map(c => cell(typeof c.value === 'function' ? c.value(r) : r[c.value])).join(';')));
    downloadText(filename, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  return {
    escapeHtml, normalize, matches, initials, toneFor, capitalize, slugify, safeFileName,
    cleanPhone, whatsappUrl,
    parseMoney, formatMoney, formatMoneyShort,
    toISODate, todayISO, parseISODate, daysFromToday, formatTime12h, to24h,
    formatDateLong, formatDateShort, relativeDayLabel, dayParts, formatTimestamp, formatTodayLong, greeting,
    uid, nowISO, clone, servicesOf, safeDataImage, formatBytes, debounce, downloadText, exportCsv
  };
})();

// Atajo para plantillas HTML
const esc = Utils.escapeHtml;
