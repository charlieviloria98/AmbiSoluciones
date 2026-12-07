/**
 * AMBI - Sistema de Gestión Segmentada
 * Módulos: Prospectos (Pre-Venta), Clientes (Post-Venta), Panel de Edición Lateral
 */

// ===================================================================
// BASE DE DATOS LOCAL / ESTADO EN MEMORIA
// ===================================================================

const DEFAULT_PROSPECTS = [
  {
    id: 'P-101',
    company: 'Hotel Dann Carlton',
    contactPerson: 'Ing. Roberto Mendoza',
    phone: '315 489 2201',
    email: 'operaciones@danncarlton.com',
    service: 'Manejo y Control Integral de Plagas',
    services: ['Manejo y Control Integral de Plagas'],
    status: 'reunion', // 'sin_contacto' | 'cotizando' | 'reunion' | 'seguimiento'
    nextAction: '2da Reunión hoy 10:45 AM (En 30 min)',
    estimatedValue: '$ 3.400.000 COP',
    notes: 'Revisión técnica de la propuesta trimestral para cocina principal y 80 habitaciones. Explicarles el protocolo con piretroides sin olor para no incomodar huéspedes.'
  },
  {
    id: 'P-102',
    company: 'Restaurante El Portal',
    contactPerson: 'Gloria Esperanza Ruiz',
    phone: '310 741 8899',
    email: 'contacto@restauranteelportal.co',
    service: 'Manejo y Control Integral de Plagas',
    services: ['Manejo y Control Integral de Plagas'],
    status: 'seguimiento',
    nextAction: 'Llamar hoy a las 3:00 PM para respuesta',
    estimatedValue: '$ 1.250.000 COP',
    notes: 'Cotización enviada el viernes. Solicitó fichas técnicas de los insumos ecológicos y garantía de cumplimiento de sanidad.'
  },
  {
    id: 'P-103',
    company: 'Bodegas & Logística del Norte',
    contactPerson: 'Andrés Felipe Gómez',
    phone: '318 632 0011',
    email: 'logistica@bodegasdelnorte.com',
    service: 'Gestión y Manejo Integral de Residuos',
    services: ['Gestión y Manejo Integral de Residuos'],
    status: 'sin_contacto',
    nextAction: 'Pendiente primer contacto (Registrado vía web)',
    estimatedValue: '$ 4.800.000 COP',
    notes: 'Requieren recolección semanal de estibas, cartón y residuos ordinarios de almacén. Llamar en horario de oficina.'
  },
  {
    id: 'P-104',
    company: 'Clínica Veterinaria Los Álamos',
    contactPerson: 'Dra. Marcela Correa',
    phone: '312 990 4455',
    email: 'gerencia@veterinarialosalamos.com',
    service: 'Gestión y Manejo Integral de Residuos',
    services: ['Gestión y Manejo Integral de Residuos'],
    status: 'cotizando',
    nextAction: 'Preparar cotización de residuos biosanitarios',
    estimatedValue: '$ 2.100.000 COP',
    notes: 'Preguntar por volumen mensual en kilos y si ya tienen contenedor rojo homologado.'
  },
  {
    id: 'P-105',
    company: 'Textiles Andinos S.A.',
    contactPerson: 'Santiago Valderrama',
    phone: '314 205 3388',
    email: 'medioambiente@textilesandinos.com',
    service: 'Asesorías y Consultorías Ambientales',
    services: ['Asesorías y Consultorías Ambientales'],
    status: 'reunion',
    nextAction: 'Reunión agendada: Miércoles 9:00 AM',
    estimatedValue: '$ 6.500.000 COP',
    notes: 'Presentar equipo de ingenieros para auditoría de vertimientos industriales.'
  },
  {
    id: 'P-106',
    company: 'Supermercado Mercamás',
    contactPerson: 'Javier Restrepo',
    phone: '317 889 0044',
    email: 'administracion@mercamas.com',
    service: 'Manejo y Control Integral de Plagas',
    services: ['Manejo y Control Integral de Plagas'],
    status: 'sin_contacto',
    nextAction: 'Llamar para coordinar visita de diagnóstico',
    estimatedValue: '$ 1.900.000 COP',
    notes: 'Problema urgente de control perimetral. Necesitan informe formal para secretaría de salud.'
  },
  {
    id: 'P-107',
    company: 'Parque Industrial Metropolitano',
    contactPerson: 'Ing. Laura Beltrán',
    phone: '311 556 7722',
    email: 'lbeltran@parquemetropolitano.org',
    service: 'Asesorías y Consultorías Ambientales',
    services: ['Asesorías y Consultorías Ambientales'],
    status: 'cotizando',
    nextAction: 'Enviada cotización, pendiente llamada de verificación',
    estimatedValue: '$ 8.900.000 COP',
    notes: 'Propuesta de plan de manejo ambiental para 40 bodegas asociadas.'
  }
];

function loadProspectsFromStorage() {
  try {
    const saved = localStorage.getItem('ambi_prospects');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Error al cargar prospectos:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_PROSPECTS));
}

function saveProspectsToStorage() {
  try {
    localStorage.setItem('ambi_prospects', JSON.stringify(prospects));
  } catch (e) {
    console.error('Error al guardar prospectos:', e);
  }
}

let prospects = loadProspectsFromStorage();

const DEFAULT_CLIENTS = [
  {
    id: 'C-201',
    company: 'Constructora Bolívar S.A.',
    nit: '860.052.148-5',
    contactPerson: 'Arq. Felipe Castro',
    phone: '318 765 4321',
    service: 'Manejo y Control Integral de Plagas • Asesorías y Consultorías Ambientales',
    services: ['Manejo y Control Integral de Plagas', 'Asesorías y Consultorías Ambientales'],
    contractedValue: '$ 4.500.000 COP',
    operationalStatus: 'por_facturar', // 'por_programar' | 'en_ejecucion' | 'por_facturar'
    address: 'Carrera 15 # 98-42, Proyecto Reserva del Parque',
    lastServiceDate: 'Servicio ejecutado el 18 de Octubre',
    notes: 'Servicio completado a conformidad. Radicado informe de bioseguridad. Proceder con factura membretada.'
  },
  {
    id: 'C-202',
    company: 'Centro Comercial Santa Fe',
    nit: '900.312.445-8',
    contactPerson: 'Sandra Milena Gómez',
    phone: '320 890 1145',
    service: 'Gestión y Manejo Integral de Residuos',
    services: ['Gestión y Manejo Integral de Residuos'],
    contractedValue: '$ 5.200.000 COP',
    operationalStatus: 'por_programar',
    address: 'Calle 185 # 45-03, Punto Limpio',
    lastServiceDate: 'Aceptó cotización • Pendiente fijar día con cuadrilla',
    notes: 'Programar cuadrilla de 2 operarios + vehículo tipo furgón para recolección los días martes y jueves.'
  },
  {
    id: 'C-203',
    company: 'Planta de Alimentos NutriValle',
    nit: '890.104.992-1',
    contactPerson: 'Javier Ordóñez',
    phone: '316 432 9988',
    service: 'Manejo y Control Integral de Plagas',
    services: ['Manejo y Control Integral de Plagas'],
    contractedValue: '$ 2.800.000 COP',
    operationalStatus: 'en_ejecucion',
    address: 'Zona Industrial Fontibón, Calle 17 # 120-40',
    lastServiceDate: 'Cuadrilla técnica en sitio hoy',
    notes: 'Ingreso únicamente con botas de seguridad y carné de afiliación a ARL vigente.'
  },
  {
    id: 'C-204',
    company: 'Laboratorios Farmacéuticos FarmaSur',
    nit: '901.003.881-2',
    contactPerson: 'Dra. Patricia Silva',
    phone: '313 778 2211',
    service: 'Asesorías y Consultorías Ambientales',
    services: ['Asesorías y Consultorías Ambientales'],
    contractedValue: '$ 5.700.000 COP',
    operationalStatus: 'por_programar',
    address: 'Autopista Norte Km 19, Parque Tecnológico',
    lastServiceDate: 'Aceptó propuesta ayer • Coordinar visita de ingeniero',
    notes: 'Coordinar visita de diagnóstico con el Ingeniero Ambiental Senior asignado.'
  }
];

function loadClientsFromStorage() {
  try {
    const saved = localStorage.getItem('ambi_clients');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Error al cargar clientes:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_CLIENTS));
}

function saveClientsToStorage() {
  try {
    localStorage.setItem('ambi_clients', JSON.stringify(clients));
  } catch (e) {
    console.error('Error al guardar clientes:', e);
  }
}

let clients = loadClientsFromStorage();

// ===================================================================
// BASE DE DATOS LOCAL: CLIENTES FINALIZADOS (HISTÓRICO)
// ===================================================================

const DEFAULT_FINISHED_CLIENTS = [
  {
    id: 'FC-301',
    company: 'Distribuciones del Caribe SAS',
    nit: '900.876.543-1',
    contactPerson: 'Carlos Mario Peña',
    phone: '311 234 5678',
    service: 'Manejo y Control Integral de Plagas',
    services: ['Manejo y Control Integral de Plagas'],
    contractedValue: '$ 3.400.000 COP',
    address: 'Vía 40 # 73-290, Bodega 4',
    completionDate: 'Finalizado el 15 de Octubre, 2026',
    notes: 'Desinfección trimestral completada a conformidad. Se expidió certificado oficial de salubridad.'
  },
  {
    id: 'FC-302',
    company: 'Centro Empresarial Las Palmas',
    nit: '860.554.321-9',
    contactPerson: 'Dra. Claudia Meza',
    phone: '315 889 4433',
    service: 'Gestión y Manejo Integral de Residuos • Asesorías y Consultorías Ambientales',
    services: ['Gestión y Manejo Integral de Residuos', 'Asesorías y Consultorías Ambientales'],
    contractedValue: '$ 7.850.000 COP',
    address: 'Calle 100 # 19A-50, Oficina 502',
    completionDate: 'Finalizado el 22 de Octubre, 2026',
    notes: 'Plan de manejo ambiental aprobado ante la autoridad ambiental. Cliente satisfecho con la asesoría.'
  }
];

let finishedClients = loadFinishedClients();

function loadFinishedClients() {
  try {
    const saved = localStorage.getItem('ambi_finished_clients');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error al cargar clientes finalizados:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_FINISHED_CLIENTS));
}

function saveFinishedClients() {
  try {
    localStorage.setItem('ambi_finished_clients', JSON.stringify(finishedClients));
  } catch (e) {
    console.error('Error al guardar clientes finalizados:', e);
  }
}

// ===================================================================
// BASE DE DATOS LOCAL: PAPELERA DE RECICLAJE
// ===================================================================

function loadTrashFromStorage() {
  try {
    const saved = localStorage.getItem('ambi_trash');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error al cargar papelera:', e);
  }
  return [];
}

function saveTrashToStorage() {
  try {
    localStorage.setItem('ambi_trash', JSON.stringify(trashItems));
  } catch (e) {
    console.error('Error al guardar papelera:', e);
  }
}

let trashItems = loadTrashFromStorage();
let activeTrashFilter = 'all';

// ===================================================================
// BASE DE DATOS LOCAL: AGENDA DE CITAS Y REUNIONES
// ===================================================================

function getTodayDateString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const DEFAULT_APPOINTMENTS = [
  {
    id: 'APT-101',
    entityType: 'prospect',
    entityId: 'P-101',
    company: 'Hotel Dann Carlton',
    contactPerson: 'Ing. Roberto Mendoza',
    phone: '315 489 2201',
    date: getTodayDateString(0),
    time: '10:45 AM',
    meetingType: 'Presentación de Propuesta Técnica',
    objective: 'Revisión técnica de la propuesta trimestral para cocina principal y 80 habitaciones.',
    service: 'Manejo y Control Integral de Plagas',
    address: 'Carrera 43A # 7-50'
  },
  {
    id: 'APT-102',
    entityType: 'client',
    entityId: 'C-202',
    company: 'Centro Comercial Santa Fe',
    contactPerson: 'Sandra Milena Gómez',
    phone: '320 890 1145',
    date: getTodayDateString(1),
    time: '08:00 AM',
    meetingType: 'Visita de Ejecución de Servicio (Cuadrilla)',
    objective: 'Coordinar cuadrilla de 2 operarios + furgón para recolección en Punto Limpio.',
    service: 'Gestión y Manejo Integral de Residuos',
    address: 'Calle 185 # 45-03, Punto Limpio'
  },
  {
    id: 'APT-103',
    entityType: 'prospect',
    entityId: 'P-105',
    company: 'Textiles Andinos S.A.',
    contactPerson: 'Santiago Valderrama',
    phone: '314 205 3388',
    date: getTodayDateString(3),
    time: '09:00 AM',
    meetingType: 'Visita Técnica de Inspección',
    objective: 'Presentar equipo de ingenieros para auditoría de vertimientos industriales.',
    service: 'Asesorías y Consultorías Ambientales',
    address: 'Autopista Sur Km 8, Parque Industrial'
  }
];

let appointments = loadAppointments();

function loadAppointments() {
  try {
    const saved = localStorage.getItem('ambi_appointments');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error al cargar agenda:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_APPOINTMENTS));
}

function saveAppointments() {
  try {
    localStorage.setItem('ambi_appointments', JSON.stringify(appointments));
  } catch (e) {
    console.error('Error al guardar agenda en localStorage:', e);
  }
}

function upsertAppointment(data) {
  const existingIdx = data.id 
    ? appointments.findIndex(a => a.id === data.id)
    : appointments.findIndex(a => a.entityType === data.entityType && a.entityId === data.entityId);

  const newApt = {
    id: (existingIdx >= 0) ? appointments[existingIdx].id : `APT-${Date.now().toString().slice(-4)}`,
    entityType: data.entityType,
    entityId: data.entityId,
    company: data.company,
    contactPerson: data.contactPerson,
    phone: data.phone,
    date: data.date,
    time: data.time || '09:00 AM',
    meetingType: data.meetingType || 'Visita / Cita Programada',
    objective: data.objective || '',
    service: data.service || '',
    address: data.address || ''
  };

  if (existingIdx >= 0) {
    appointments[existingIdx] = newApt;
  } else {
    appointments.unshift(newApt);
  }

  saveAppointments();
  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('appointments', newApt.id, newApt);
  }
  return newApt;
}

const DEFAULT_SERVICES = [
  {
    id: 'S-1',
    title: 'Manejo y Control Integral de Plagas',
    category: 'Desinfección & Fumigación',
    price: '$ 3.400.000 COP',
    theme: 'amber',
    icon: 'bug',
    includes: 'Inspección perimetral, aspersión focalizada, termonebulización y certificado oficial de salubridad.',
    durability: '3 meses de garantía',
    materials: 'Piretroides ecológicos y geles sin olor',
    staff: '2 Técnicos certificados',
    schedule: 'Nocturno o fines de semana (4 horas)'
  },
  {
    id: 'S-2',
    title: 'Asesorías y Consultorías Ambientales',
    category: 'Auditorías & Permisos',
    price: '$ 4.500.000 COP',
    theme: 'emerald',
    icon: 'leaf',
    includes: 'Diagnóstico de cumplimiento ambiental, trámite de permisos ante corporaciones y plan de gestión de vertimientos.',
    durability: 'Dictamen con vigencia anual',
    materials: 'Software de modelación y formatos oficiales',
    staff: '1 Ingeniero Ambiental Senior',
    schedule: 'Lunes a Viernes jornada diurna'
  },
  {
    id: 'S-3',
    title: 'Gestión y Manejo Integral de Residuos',
    category: 'Recolección & Disposición',
    price: '$ 2.800.000 COP',
    theme: 'blue',
    icon: 'trash-2',
    includes: 'Recolección especializada de residuos ordinarios y peligrosos (RESPEL), pesaje en sitio y certificado de celda de seguridad.',
    durability: 'Certificado por manifiesto de carga',
    materials: 'Contenedores rotulados, bolsas de alta densidad',
    staff: 'Conductor + 2 Operarios de cargue',
    schedule: 'Rutas programadas 6:00 AM a 2:00 PM'
  }
];

let servicesCatalog = loadServices();

function loadServices() {
  try {
    const saved = localStorage.getItem('ambi_services_catalog');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const seen = new Set();
        const deduplicated = [];
        parsed.forEach(s => {
          let canonicalTitle = s.title;
          const lower = (s.title || '').toLowerCase();
          if (lower.includes('plaga') || lower.includes('fumiga')) canonicalTitle = 'Manejo y Control Integral de Plagas';
          else if (lower.includes('residuo') || lower.includes('respel')) canonicalTitle = 'Gestión y Manejo Integral de Residuos';
          else if (lower.includes('ambiental') || lower.includes('asesor')) canonicalTitle = 'Asesorías y Consultorías Ambientales';

          if (!seen.has(canonicalTitle)) {
            seen.add(canonicalTitle);
            deduplicated.push({ ...s, title: canonicalTitle });
          }
        });
        if (deduplicated.length > 0) return deduplicated;
      }
    }
  } catch (e) {
    console.error('Error al cargar servicios desde localStorage:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_SERVICES));
}

function saveServicesToStorage() {
  try {
    localStorage.setItem('ambi_services_catalog', JSON.stringify(servicesCatalog));
  } catch (e) {
    console.error('Error al guardar servicios en localStorage:', e);
  }
}

// ===================================================================
// CONFIGURACIÓN DE ESTADOS COMERCIALES DINÁMICOS
// ===================================================================

const COLOR_CONFIGS = {
  emerald: { emoji: '🟢', dotClass: 'dot-emerald', badgeClass: 'badge-emerald', label: 'Verde' },
  blue: { emoji: '🔵', dotClass: 'dot-blue', badgeClass: 'badge-primary', label: 'Azul' },
  amber: { emoji: '🟡', dotClass: 'dot-amber', badgeClass: 'badge-amber', label: 'Ámbar' },
  orange: { emoji: '🟠', dotClass: 'dot-orange', badgeClass: 'badge-orange', label: 'Naranja' },
  purple: { emoji: '🟣', dotClass: 'dot-purple', badgeClass: 'badge-purple', label: 'Púrpura' },
  red: { emoji: '🔴', dotClass: 'dot-red', badgeClass: 'badge-rose', label: 'Rojo' },
  gray: { emoji: '⚪', dotClass: 'dot-gray', badgeClass: 'badge-gray', label: 'Gris' }
};

const DEFAULT_PROSPECT_STATUSES = [
  { id: 'sin_contacto', name: 'Sin Contacto Aún', color: 'gray' },
  { id: 'cotizando', name: 'Cotizando / Enviada', color: 'blue' },
  { id: 'reunion', name: 'Reunión Agendada', color: 'amber' },
  { id: 'seguimiento', name: 'En Seguimiento', color: 'orange' }
];

let prospectStatuses = loadProspectStatuses();

function loadProspectStatuses() {
  try {
    const saved = localStorage.getItem('ambi_prospect_statuses');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Error al cargar estados de prospectos:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_PROSPECT_STATUSES));
}

function saveProspectStatuses() {
  try {
    localStorage.setItem('ambi_prospect_statuses', JSON.stringify(prospectStatuses));
  } catch (e) {
    console.error('Error al guardar estados de prospectos:', e);
  }
}

function getStatusConfig(statusId) {
  const found = prospectStatuses.find(s => s.id === statusId);
  if (found) {
    const colorInfo = COLOR_CONFIGS[found.color] || COLOR_CONFIGS.gray;
    return {
      id: found.id,
      name: found.name,
      color: found.color,
      emoji: colorInfo.emoji,
      dotClass: colorInfo.dotClass,
      badgeClass: colorInfo.badgeClass
    };
  }
  return {
    id: statusId,
    name: statusId,
    color: 'gray',
    emoji: '⚪',
    dotClass: 'dot-gray',
    badgeClass: 'badge-gray'
  };
}

let activeProspectFilter = 'all';
let activeClientFilter = 'all';
let currentDrawerEntity = null; // { type: 'prospect' | 'client', id: string }

// ===================================================================
// INICIALIZACIÓN
// ===================================================================

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initSidebarToggle();
  renderProspectFilterTabs();
  initFilterTabs();
  populateProspectStatusDropdowns();
  initKeyboardShortcuts();
  
  renderProspects();
  renderClients();
  renderFinishedClients();
  renderCalendar();
  renderCatalogServices();
  renderTrash();
  updateCounters();
  updateDashboardKpis();
  setTimeout(() => {
    initDashboardCharts();
  }, 100);

  // Inicialización de sincronización en la nube con Firebase Cloud Firestore
  if (window.firebaseSync && window.firebaseSync.isReady()) {
    window.onFirebaseProspectsUpdated = (data) => {
      prospects = data;
      saveProspectsToStorage();
      renderProspects();
      updateCounters();
      updateDashboardKpis();
    };

    window.onFirebaseClientsUpdated = (data) => {
      clients = data;
      saveClientsToStorage();
      renderClients();
      updateCounters();
      updateDashboardKpis();
    };

    window.onFirebaseFinishedClientsUpdated = (data) => {
      finishedClients = data;
      saveFinishedClients();
      renderFinishedClients();
      updateCounters();
      updateDashboardKpis();
    };

    window.onFirebaseAppointmentsUpdated = (data) => {
      appointments = data;
      saveAppointments();
      renderCalendar();
      updateCounters();
    };

    window.onFirebaseServicesUpdated = (data) => {
      servicesCatalog = data;
      saveServicesToStorage();
      renderCatalogServices();
      updateDashboardKpis();
    };

    window.onFirebaseStatusesUpdated = (data) => {
      prospectStatuses = data;
      saveProspectStatuses();
      renderProspectFilterTabs();
      renderProspectStatusesManageList();
      populateProspectStatusDropdowns();
      renderProspects();
      updateCounters();
    };

    window.onFirebaseTrashUpdated = (data) => {
      trashItems = data;
      saveTrashToStorage();
      renderTrash();
      updateCounters();
    };

    (async () => {
      try {
        await Promise.all([
          window.firebaseSync.seedIfEmpty('prospects', DEFAULT_PROSPECTS),
          window.firebaseSync.seedIfEmpty('clients', DEFAULT_CLIENTS),
          window.firebaseSync.seedIfEmpty('finished_clients', DEFAULT_FINISHED_CLIENTS),
          window.firebaseSync.seedIfEmpty('appointments', DEFAULT_APPOINTMENTS),
          window.firebaseSync.seedIfEmpty('services_catalog', DEFAULT_SERVICES),
          window.firebaseSync.seedIfEmpty('prospect_statuses', DEFAULT_PROSPECT_STATUSES)
        ]);
      } catch (err) {
        console.warn('Error en seeding:', err);
      }
      window.firebaseSync.initListeners();
    })();
  }

  if (window.lucide) {
    window.lucide.createIcons();
  }
});

const TITLES_MAP = {
  prospects: 'Listado de Prospectos (Pre-Venta)',
  clients: 'Directorio de Clientes Oficiales (Post-Venta)',
  'finished-clients': 'Clientes Finalizados (Histórico de Servicios)',
  calendar: 'Agenda de Citas & Seguimiento',
  quotes: 'Catálogo & Cotizaciones',
  trash: 'Papelera de Reciclaje (Registros Eliminados)',
  dashboard: 'Dashboard Operativo & Recursos | Ambisoluciones'
};

// ===================================================================
// RENDERIZADO DE PROSPECTOS (PRE-VENTA)
// ===================================================================

function renderProspects() {
  const container = document.getElementById('prospectsListContainer');
  if (!container) return;

  const searchQuery = (document.getElementById('searchProspectInput')?.value || '').toLowerCase().trim();

  const filtered = prospects.filter(p => {
    const matchesFilter = (activeProspectFilter === 'all') || (p.status === activeProspectFilter);
    const servicesText = (Array.isArray(p.services) ? p.services.join(' ') : (p.service || '')).toLowerCase();
    const matchesSearch = !searchQuery || 
      p.company.toLowerCase().includes(searchQuery) ||
      p.contactPerson.toLowerCase().includes(searchQuery) ||
      p.phone.includes(searchQuery) ||
      servicesText.includes(searchQuery);

    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-list-state">
        <i data-lucide="inbox"></i>
        <h3>No se encontraron prospectos en este filtro</h3>
        <p>Prueba seleccionando otra pestaña o borrando el buscador.</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = filtered.map(p => {
    const statusCfg = getStatusConfig(p.status);
    const statusBadge = `<span class="badge ${statusCfg.badgeClass}">${statusCfg.emoji} ${escapeHtml(statusCfg.name)}</span>`;

    const cleanPhone = p.phone.replace(/\s+/g, '');

    const pServices = (Array.isArray(p.services) && p.services.length > 0)
      ? p.services
      : (p.service ? p.service.split('•').map(s => s.trim()) : []);

    let servicesMarkup = '';
    if (pServices.length <= 1) {
      const sTitle = pServices[0] || p.service || 'Sin servicio asignado';
      servicesMarkup = `
        <span class="service-title" title="${escapeHtml(sTitle)}">
          <i data-lucide="tag" style="width:14px; height:14px; color: #059669; flex-shrink:0;"></i>
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(sTitle)}</span>
        </span>
      `;
    } else {
      servicesMarkup = `
        <div class="services-chips-container">
          <div class="services-summary-row">
            <span class="badge badge-emerald" style="font-size:0.68rem; padding:2px 7px;">
              <i data-lucide="layers" style="width:11px; height:11px;"></i> ${pServices.length} Servicios Acordados
            </span>
          </div>
          <div class="services-pills-list">
            ${pServices.map(s => `<span class="service-pill" title="${escapeHtml(s)}">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div class="list-item-card" id="card-${p.id}" onclick="openProspectDrawer('${p.id}')" title="Clic para abrir y editar la ficha de ${p.company}">
        <!-- Col 1: Nombre & Contacto -->
        <div class="item-main-info">
          <div class="item-avatar">${p.company.substring(0, 2).toUpperCase()}</div>
          <div class="item-titles">
            <h3 class="item-name" title="${p.company}">
              ${p.company}
              <i data-lucide="edit-3" style="width:13px; height:13px; color:#94A3B8;"></i>
            </h3>
            <div class="item-contact">
              <i data-lucide="user"></i>
              <span>${p.contactPerson}</span>
            </div>
            <div class="item-contact">
              <i data-lucide="phone"></i>
              <span>${p.phone}</span>
              <a href="https://wa.me/57${cleanPhone}" target="_blank" onclick="event.stopPropagation()" title="Escribir al WhatsApp" style="color: #10B981; margin-left: 4px; display:inline-flex;">
                <i data-lucide="message-circle" style="width:14px; height:14px;"></i>
              </a>
            </div>
            ${p.email ? `
            <div class="item-contact">
              <i data-lucide="mail"></i>
              <span>${escapeHtml(p.email)}</span>
              <a href="mailto:${escapeHtml(p.email)}" onclick="event.stopPropagation()" title="Enviar correo a ${escapeHtml(p.email)}" style="color: #0284C7; margin-left: 4px; display:inline-flex;">
                <i data-lucide="send" style="width:13px; height:13px;"></i>
              </a>
            </div>` : ''}
          </div>
        </div>

        <!-- Col 2: Servicios Solicitados & Valor Estimado -->
        <div class="item-service-col">
          ${servicesMarkup}
          <span class="service-value">Est: ${escapeHtml(p.estimatedValue)}</span>
        </div>

        <!-- Col 3: Estado & Próxima Acción -->
        <div class="item-status-col">
          <div class="status-row">
            ${statusBadge}
          </div>
          <div class="next-action-text" title="${p.nextAction}">
            <i data-lucide="clock"></i>
            <span><strong>Próxima acción:</strong> ${p.nextAction}</span>
          </div>
        </div>

        <!-- Col 4: Acciones Operativas Pre-Venta -->
        <div class="item-actions-col">
          <button class="btn btn-sm btn-quote" onclick="event.stopPropagation(); openProspectQuoteModal('${p.id}')" title="Realizar o descargar cotización formal en PDF">
            <i data-lucide="file-spreadsheet"></i>
            <span>${p.quoteData ? 'Cotización' : 'Cotizar'}</span>
          </button>
          <button class="btn btn-convert" onclick="event.stopPropagation(); convertToClient('${p.id}')" title="Convertir este prospecto en Cliente Oficial confirmado">
            <i data-lucide="user-check"></i>
            <span>Convertir a Cliente</span>
          </button>
          <button class="icon-action-btn delete-btn" onclick="event.stopPropagation(); deleteProspect('${p.id}')" title="Eliminar este prospecto">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

// ===================================================================
// RENDERIZADO DE CLIENTES (POST-VENTA)
// ===================================================================

function renderClients() {
  const container = document.getElementById('clientsListContainer');
  if (!container) return;

  const searchQuery = (document.getElementById('searchClientInput')?.value || '').toLowerCase().trim();

  const filtered = clients.filter(c => {
    const matchesFilter = (activeClientFilter === 'all') || (c.operationalStatus === activeClientFilter);
    const matchesSearch = !searchQuery || 
      c.company.toLowerCase().includes(searchQuery) ||
      c.nit.toLowerCase().includes(searchQuery) ||
      c.contactPerson.toLowerCase().includes(searchQuery) ||
      c.service.toLowerCase().includes(searchQuery);

    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-list-state">
        <i data-lucide="building-2"></i>
        <h3>No hay clientes en esta categoría</h3>
        <p>Selecciona otra pestaña o busca por otro término.</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = filtered.map(c => {
    let opBadge = '';

    if (c.operationalStatus === 'por_programar') {
      opBadge = '<span class="badge badge-amber">🚜 Por Programar Visita</span>';
    } else if (c.operationalStatus === 'en_ejecucion') {
      opBadge = '<span class="badge badge-primary">🛠️ En Ejecución Técnica</span>';
    } else if (c.operationalStatus === 'por_facturar') {
      opBadge = '<span class="badge badge-purple">🧾 Listo para Facturar</span>';
    }

    return `
      <div class="list-item-card" onclick="openClientDrawer('${c.id}')" title="Clic para ver o editar la ficha técnica de ${c.company}">
        <!-- Col 1: Datos de la Empresa Confirmada -->
        <div class="item-main-info">
          <div class="item-avatar client-avatar">${c.company.substring(0, 2).toUpperCase()}</div>
          <div class="item-titles">
            <h3 class="item-name" title="${c.company}">
              ${c.company}
              <i data-lucide="edit-3" style="width:13px; height:13px; color:#94A3B8;"></i>
            </h3>
            <div class="item-contact">
              <strong>NIT:</strong> ${c.nit}
            </div>
            <div class="item-contact">
              <i data-lucide="user"></i>
              <span>${c.contactPerson} (${c.phone})</span>
            </div>
          </div>
        </div>

        <!-- Col 2: Servicio Contratado & Valor Cerrado -->
        <div class="item-service-col">
          ${(() => {
            const cServices = (Array.isArray(c.services) && c.services.length > 0)
              ? c.services
              : (c.service ? c.service.split('•').map(s => s.trim()) : []);

            if (cServices.length <= 1) {
              const sTitle = cServices[0] || c.service || 'Servicio General';
              return `
                <span class="service-title" title="${escapeHtml(sTitle)}">
                  <i data-lucide="shield-check" style="width:14px; height:14px; color: #10B981; flex-shrink:0;"></i>
                  <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(sTitle)}</span>
                </span>
              `;
            } else {
              return `
                <div class="services-chips-container">
                  <div class="services-summary-row">
                    <span class="badge badge-emerald" style="font-size:0.68rem; padding:2px 7px;">
                      <i data-lucide="layers" style="width:11px; height:11px;"></i> ${cServices.length} Servicios Contratados
                    </span>
                  </div>
                  <div class="services-pills-list">
                    ${cServices.map(s => `<span class="service-pill" title="${escapeHtml(s)}">${escapeHtml(s)}</span>`).join('')}
                  </div>
                </div>
              `;
            }
          })()}
          <span class="service-value" style="color: #047857; font-size: 0.82rem;">${c.contractedValue}</span>
        </div>

        <!-- Col 3: Estado Operativo -->
        <div class="item-status-col">
          <div class="status-row">
            ${opBadge}
          </div>
          <div class="next-action-text" title="${c.address}">
            <i data-lucide="map-pin"></i>
            <span>${c.address}</span>
          </div>
          <small style="color: #64748B; font-size: 0.72rem;">${c.lastServiceDate}</small>
        </div>

        <!-- Col 4: Acciones Clientes -->
        <div class="item-actions-col">
          <button class="btn btn-sm btn-download-quote" onclick="event.stopPropagation(); downloadQuotedWork('${c.id}')" title="Descargar orden y ficha técnica de trabajos cotizados en PDF (sin precios)">
            <i data-lucide="file-down"></i>
            <span>Descargar Trabajo Cotizado</span>
          </button>
          <button class="btn btn-sm btn-finish" onclick="event.stopPropagation(); finishClient('${c.id}')" title="Marcar servicio como finalizado y mover a Clientes Finalizados">
            <i data-lucide="check-check"></i>
            <span>Finalizar</span>
          </button>
          <button class="icon-action-btn delete-btn" onclick="event.stopPropagation(); deleteClient('${c.id}')" title="Eliminar cliente">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

// ===================================================================
// PANEL LATERAL DESLIZANTE (DRAWER DE EDICIÓN DEL PROSPECTO)
// ===================================================================

window.openProspectDrawer = function(prospectId) {
  const p = prospects.find(item => item.id === prospectId);
  if (!p) return;

  currentDrawerEntity = { type: 'prospect', id: prospectId };
  drawerActiveProspectStatus = p.status;

  const drawerContent = document.getElementById('drawerContent');
  if (!drawerContent) return;

  const cleanPhone = p.phone.replace(/\s+/g, '');

  const existingApt = (typeof appointments !== 'undefined') ? appointments.find(a => a.entityType === 'prospect' && a.entityId === prospectId) : null;
  const defaultDate = existingApt ? existingApt.date : '';
  const defaultTime = existingApt ? (existingApt.time.replace(/[^0-9:]/g, '') || '09:00') : '09:00';
  const defaultType = existingApt ? existingApt.meetingType : 'Visita técnica de inspección';

  drawerContent.innerHTML = `
    <!-- HEADER DEL DRAWER -->
    <div class="drawer-header">
      <div class="drawer-header-left">
        <span class="badge badge-amber">ETAPA PRE-VENTA</span>
        <span style="font-size:0.78rem; color:#64748B;">ID: ${p.id}</span>
      </div>
      <button class="drawer-close-btn" onclick="closeDrawer()" title="Cerrar panel"><i data-lucide="x"></i></button>
    </div>

    <!-- CUERPO DEL MODAL CENTRAL (2 COLUMNAS ORGANIZADAS) -->
    <div class="drawer-body">
      <!-- Título de la Ficha -->
      <div class="drawer-title-section">
        <h2 class="drawer-company-title">${p.company}</h2>
        <div class="drawer-company-subtitle">
          <i data-lucide="user"></i> <span>${p.contactPerson}</span> • 
          <i data-lucide="phone"></i> <span>${p.phone}</span>
          <a href="https://wa.me/57${cleanPhone}" target="_blank" style="color:#10B981; display:inline-flex; align-items:center;" title="Abrir WhatsApp">
            <i data-lucide="message-circle" style="width:14px; height:14px;"></i>
          </a>
          ${p.email ? ` • <i data-lucide="mail"></i> <span>${escapeHtml(p.email)}</span> <a href="mailto:${escapeHtml(p.email)}" style="color:#0284C7; display:inline-flex; align-items:center;" title="Enviar correo"><i data-lucide="send" style="width:12px; height:12px; margin-left:3px;"></i></a>` : ''}
        </div>
      </div>

      <div class="drawer-two-col-grid">
        <!-- COLUMNA IZQUIERDA: ESTADO, CITAS Y NOTAS -->
        <div class="drawer-col-stack">
          <!-- SECCIÓN 1: CAMBIAR ESTADO COMERCIAL (DINÁMICO) -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="git-commit"></i> ESTADO EN EL EMBUDO COMERCIAL:
            </div>
            <div class="status-selector-grid">
              ${prospectStatuses.map(st => {
                const cfg = getStatusConfig(st.id);
                return `
                  <button type="button" class="status-choice-btn ${p.status === st.id ? 'selected' : ''}" onclick="setProspectStatusInDrawer('${st.id}', event)">
                    <span class="status-indicator-dot ${cfg.dotClass}"></span>
                    <span>${cfg.emoji} ${escapeHtml(st.name)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <!-- SECCIÓN 2: PROGRAMAR REUNIÓN O VISITA CON CALENDARIO (DESPLEGABLE + HISTÓRICO) -->
          <div class="drawer-section-card drawer-meeting-box">
            <div class="schedule-accordion-header" id="prospectScheduleHeader" onclick="toggleDrawerScheduleForm('prospect')">
              <div class="schedule-accordion-title">
                <i data-lucide="calendar-clock"></i>
                <span>AGENDAR VISITA O REUNIÓN EN CALENDARIO</span>
              </div>
              <div class="schedule-accordion-right">
                <span class="schedule-toggle-pill" id="prospectScheduleTogglePill">
                  <i data-lucide="plus" style="width:12px; height:12px;"></i> Agendar
                </span>
                <i data-lucide="chevron-down" class="schedule-chevron"></i>
              </div>
            </div>

            <div class="schedule-accordion-body" id="prospectScheduleBody">
              <div class="calendar-schedule-card">
                <div style="font-size:0.75rem; font-weight:700; color:#78350F; margin-bottom:8px; display:flex; align-items:center; gap:5px;">
                  <i data-lucide="calendar" style="width:14px; height:14px;"></i> Selecciona el día y hora para la nueva cita:
                </div>

                <div style="display:grid; grid-template-columns: 1fr 120px; gap:8px;">
                  <div>
                    <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Día en Calendario *</label>
                    <input type="date" id="drawerActionDate" class="schedule-date-input" value="" onchange="handleDrawerScheduleDateChange()">
                  </div>
                  <div>
                    <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Hora</label>
                    <input type="time" id="drawerActionTime" class="schedule-time-input" value="09:00" onchange="handleDrawerScheduleDateChange()">
                  </div>
                </div>

                <div class="quick-dates-row">
                  <span class="quick-date-label">Accesos rápidos:</span>
                  <button type="button" class="quick-date-pill" onclick="setQuickDrawerDate(0)">Hoy</button>
                  <button type="button" class="quick-date-pill" onclick="setQuickDrawerDate(1)">Mañana</button>
                  <button type="button" class="quick-date-pill" onclick="setQuickDrawerDate(3)">En 3 días</button>
                  <button type="button" class="quick-date-pill" onclick="setQuickDrawerDate(7)">En 1 semana</button>
                </div>

                <div style="margin-top:6px;">
                  <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Tipo de Compromiso / Cita</label>
                  <select id="drawerMeetingType" class="schedule-date-input" style="padding:6px 10px;" onchange="handleDrawerScheduleDateChange()">
                    <option value="Visita técnica de inspección">🏢 Visita técnica de inspección en sitio</option>
                    <option value="Reunión de presentación de cotización">📑 Reunión de presentación de cotización</option>
                    <option value="Reunión de cierre de contrato">🤝 Reunión de negociación / cierre</option>
                    <option value="Llamada de seguimiento">📞 Llamada telefónica de seguimiento</option>
                  </select>
                </div>

                <div style="margin-top:8px;">
                  <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Nota o detalle de la cita (Opcional)</label>
                  <input type="text" id="drawerAppointmentNote" class="schedule-date-input" placeholder="Ej: Revisar áreas comunes y trampa de grasa">
                </div>

                <div style="margin-top:10px; display:flex; justify-content:flex-end;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="addEntityAppointmentFromDrawer('prospect', '${p.id}')" style="background:#D97706; border-color:#B45309;">
                    <i data-lucide="calendar-plus"></i> <span>Agendar Cita</span>
                  </button>
                </div>
              </div>

              <div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
                <label style="font-size:0.74rem; font-weight:700; color:#475569;">Resumen de la Próxima Acción (Editable):</label>
                <input type="text" id="drawerNextAction" class="drawer-textarea" style="min-height:auto; padding:8px 12px;" value="${escapeHtml(p.nextAction)}" placeholder="Ej: Visita técnica agendada para el viernes 31 de Octubre a las 09:00 AM">
              </div>
            </div>

            <!-- HISTÓRICO DE CITAS AGENDADAS (CUADRITOS) -->
            <div id="drawerProspectAppointmentsList" class="appointments-history-wrapper">
              ${renderDrawerAppointmentsHistoryHtml('prospect', p)}
            </div>
          </div>

          <!-- SECCIÓN 3: NOTAS DE CONVERSACIÓN / BITÁCORA -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="file-text"></i> NOTAS & BITÁCORA COMERCIAL:
            </div>
            <div class="notes-container">
              <textarea id="drawerNotes" class="drawer-textarea" rows="4" placeholder="Escribe aquí los acuerdos de la conversación, dudas del cliente, objeciones o lo que le vas a proponer en la siguiente llamada...">${p.notes || ''}</textarea>
              <span class="notes-hint">💡 Estas notas te permiten recordar exactamente en qué quedaste con cada persona.</span>
            </div>
          </div>
        </div>

        <!-- COLUMNA DERECHA: COTIZACIÓN Y DATOS DE CONTACTO -->
        <div class="drawer-col-stack">
          <!-- SECCIÓN COTIZACIÓN FORMAL (ACCESO DIRECTO A COTIZADOR Y PDF) -->
          <div class="drawer-section-card" style="background: linear-gradient(135deg, #F0FDF4 0%, #ECFDF5 100%); border: 1.5px solid #A7F3D0;">
            <div style="display:flex; flex-direction:column; gap:10px;">
              <div>
                <div style="font-size:0.75rem; font-weight:800; color:#065F46; text-transform:uppercase; letter-spacing:0.5px; display:flex; align-items:center; gap:6px;">
                  <i data-lucide="file-spreadsheet" style="width:16px; height:16px; color:#059669;"></i>
                  COTIZACIÓN FORMAL DE SERVICIOS
                </div>
                <p style="font-size:0.82rem; color:#064E3B; margin:5px 0 0 0; line-height:1.45;">
                  ${p.quoteData ? `<strong>Cotización activa:</strong> ${p.estimatedValue || '$ 0'} (${p.quoteData.items?.length || 0} servicio(s) cotizado(s))` : 'Genera una cotización detallada con cantidades, valores unitarios, cronograma de fases y descarga en PDF.'}
                </p>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                ${p.quoteData ? `
                  <button type="button" class="btn btn-sm btn-outline" onclick="openProspectQuotePdfModal(prospects.find(item => item.id === '${p.id}'))" title="Ver y descargar PDF">
                    <i data-lucide="file-text"></i> <span>Ver / Descargar PDF</span>
                  </button>
                ` : ''}
                <button type="button" class="btn btn-sm btn-quote" onclick="openProspectQuoteModal('${p.id}')">
                  <i data-lucide="${p.quoteData ? 'edit-3' : 'plus-circle'}"></i>
                  <span>${p.quoteData ? 'Editar Cotización' : 'Realizar Cotización'}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- SECCIÓN 4: INFORMACIÓN COMERCIAL EDITABLE -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="building"></i> DATOS DE CONTACTO Y PRESUPUESTO:
            </div>
            <div class="drawer-fields-grid">
              <div class="drawer-input-group" style="grid-column: span 2;">
                <label>Empresa / Razón Social</label>
                <input type="text" id="drawerCompany" value="${escapeHtml(p.company)}">
              </div>
              <div class="drawer-input-group">
                <label>Persona de Contacto</label>
                <input type="text" id="drawerContactPerson" value="${escapeHtml(p.contactPerson)}">
              </div>
              <div class="drawer-input-group">
                <label>Teléfono / Celular</label>
                <input type="text" id="drawerPhone" value="${escapeHtml(p.phone)}">
              </div>
              <div class="drawer-input-group" style="grid-column: span 2;">
                <label>Correo Electrónico</label>
                <input type="email" id="drawerEmail" value="${escapeHtml(p.email || '')}" placeholder="contacto@empresa.com">
              </div>
              <div class="drawer-input-group" style="grid-column: span 2;">
                <label>Presupuesto Estimado</label>
                <input type="text" id="drawerEstimatedValue" value="${escapeHtml(p.estimatedValue)}">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- FOOTER DEL DRAWER CON BOTONES DE ACCIÓN -->
    <div class="drawer-footer">
      <button class="btn btn-danger-outline" onclick="deleteProspect('${p.id}')" title="Eliminar este prospecto">
        <i data-lucide="trash-2"></i>
        <span>Eliminar Prospecto</span>
      </button>

      <div style="display:flex; align-items:center; gap:8px;">
        <button type="button" class="btn btn-quote" onclick="openProspectQuoteModal('${p.id}')" title="Realizar o ver cotización formal en PDF">
          <i data-lucide="file-spreadsheet"></i>
          <span>${p.quoteData ? 'Ver Cotización' : 'Cotizar'}</span>
        </button>

        <button class="btn btn-convert" onclick="convertToClientFromDrawer('${p.id}')" title="Convertir a cliente oficial">
          <i data-lucide="user-check"></i>
          <span>Convertir a Cliente</span>
        </button>

        <button class="btn btn-primary" onclick="saveProspectDrawerChanges('${p.id}')">
          <i data-lucide="save"></i>
          <span>Guardar Cambios</span>
        </button>
      </div>
    </div>
  `;

  openDrawer();
  if (window.lucide) window.lucide.createIcons();
};

let drawerActiveProspectStatus = null;
let drawerActiveClientStatus = null;

window.setProspectStatusInDrawer = function(newStatus, ev) {
  drawerActiveProspectStatus = newStatus;
  const buttons = document.querySelectorAll('.status-choice-btn');
  buttons.forEach(btn => btn.classList.remove('selected'));
  
  if (ev && ev.currentTarget) {
    ev.currentTarget.classList.add('selected');
  }

  // Si selecciona "reunion", sugerir agendar reunión
  if (newStatus === 'reunion') {
    const nextActionInput = document.getElementById('drawerNextAction');
    if (nextActionInput && (!nextActionInput.value || nextActionInput.value.includes('Primer contacto'))) {
      nextActionInput.value = 'Reunión agendada para el día [Definir fecha/hora]';
    }
  }

  showToast('Estado seleccionado. Recuerda pulsar "Guardar Cambios".');
};

window.setQuickActionText = function(text) {
  const input = document.getElementById('drawerNextAction');
  if (input) {
    input.value = text;
    input.focus();
  }
};

window.saveProspectDrawerChanges = function(prospectId) {
  const p = prospects.find(item => item.id === prospectId);
  if (!p) return;

  if (drawerActiveProspectStatus) {
    p.status = drawerActiveProspectStatus;
  }

  p.company = document.getElementById('drawerCompany').value.trim() || p.company;
  p.contactPerson = document.getElementById('drawerContactPerson').value.trim() || p.contactPerson;
  p.phone = document.getElementById('drawerPhone').value.trim() || p.phone;
  p.email = document.getElementById('drawerEmail') ? document.getElementById('drawerEmail').value.trim() : (p.email || '');
  p.estimatedValue = document.getElementById('drawerEstimatedValue').value.trim() || p.estimatedValue;
  p.nextAction = document.getElementById('drawerNextAction').value.trim() || 'Llamada pendiente';
  p.notes = document.getElementById('drawerNotes').value.trim();

  saveProspectsToStorage();
  renderProspects();
  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('prospects', p.id, p);
  }

  // Si el usuario seleccionó una fecha en el formulario de citas y no pulsó "Agendar Cita", agendarla automáticamente
  const scheduleDateInput = document.getElementById('drawerActionDate');
  if (scheduleDateInput && scheduleDateInput.value) {
    addEntityAppointmentFromDrawer('prospect', p.id, true);
  }

  renderCalendar();
  updateCounters();
  closeDrawer();
  showToast(`Ficha de "${p.company}" actualizada.`);
};

window.convertToClientFromDrawer = function(prospectId) {
  saveProspectDrawerChanges(prospectId);
  convertToClient(prospectId);
  closeDrawer();
};

// ===================================================================
// PANEL LATERAL DESLIZANTE (DRAWER DE EDICIÓN DEL CLIENTE)
// ===================================================================

window.openClientDrawer = function(clientId) {
  const c = clients.find(item => item.id === clientId);
  if (!c) return;

  currentDrawerEntity = { type: 'client', id: clientId };
  drawerActiveClientStatus = c.operationalStatus;

  const drawerContent = document.getElementById('drawerContent');
  if (!drawerContent) return;

  const cleanPhone = c.phone.replace(/\s+/g, '');

  const existingClientApt = (typeof appointments !== 'undefined') ? appointments.find(a => a.entityType === 'client' && a.entityId === clientId) : null;
  const defaultClientDate = existingClientApt ? existingClientApt.date : '';
  const defaultClientTime = existingClientApt ? (existingClientApt.time.replace(/[^0-9:]/g, '') || '08:00') : '08:00';
  const defaultClientType = existingClientApt ? existingClientApt.meetingType : 'Visita de Ejecución Técnica (Cuadrilla)';

  drawerContent.innerHTML = `
    <!-- HEADER DEL DRAWER -->
    <div class="drawer-header">
      <div class="drawer-header-left">
        <span class="badge badge-emerald">CLIENTE OFICIAL</span>
        <span style="font-size:0.78rem; color:#64748B;">ID: ${c.id}</span>
      </div>
      <button class="drawer-close-btn" onclick="closeDrawer()" title="Cerrar panel"><i data-lucide="x"></i></button>
    </div>

    <!-- CUERPO DEL MODAL CENTRAL (2 COLUMNAS ORGANIZADAS) -->
    <div class="drawer-body">
      <div class="drawer-title-section">
        <h2 class="drawer-company-title">${c.company}</h2>
        <div class="drawer-company-subtitle">
          <strong>NIT:</strong> <span>${c.nit}</span> • 
          <i data-lucide="user"></i> <span>${c.contactPerson}</span> • 
          <i data-lucide="phone"></i> <span>${c.phone}</span>
          <a href="https://wa.me/57${cleanPhone}" target="_blank" style="color:#10B981; display:inline-flex; align-items:center;" title="Abrir WhatsApp">
            <i data-lucide="message-circle" style="width:14px; height:14px;"></i>
          </a>
        </div>
      </div>

      <div class="drawer-two-col-grid">
        <!-- COLUMNA IZQUIERDA: ESTADO OPERATIVO, VISITAS Y NOTAS -->
        <div class="drawer-col-stack">
          <!-- ESTADO OPERATIVO -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="truck"></i> ESTADO OPERATIVO DEL SERVICIO:
            </div>
            <div class="status-selector-grid">
              <button type="button" class="status-choice-btn ${c.operationalStatus === 'por_programar' ? 'selected' : ''}" onclick="setClientStatusInDrawer('por_programar', event)">
                <span class="status-indicator-dot dot-amber"></span>
                <span>🚜 Por Programar Visita</span>
              </button>
              <button type="button" class="status-choice-btn ${c.operationalStatus === 'en_ejecucion' ? 'selected' : ''}" onclick="setClientStatusInDrawer('en_ejecucion', event)">
                <span class="status-indicator-dot dot-blue"></span>
                <span>🛠️ En Ejecución Técnica</span>
              </button>
              <button type="button" class="status-choice-btn ${c.operationalStatus === 'por_facturar' ? 'selected' : ''}" onclick="setClientStatusInDrawer('por_facturar', event)">
                <span class="status-indicator-dot dot-purple"></span>
                <span>🧾 Listo para Facturar</span>
              </button>
            </div>
          </div>

          <!-- PROGRAMACIÓN DE VISITA Y FECHAS (DESPLEGABLE + HISTÓRICO) -->
          <div class="drawer-section-card drawer-meeting-box">
            <div class="schedule-accordion-header" id="clientScheduleHeader" onclick="toggleDrawerScheduleForm('client')">
              <div class="schedule-accordion-title">
                <i data-lucide="calendar-clock"></i>
                <span>AGENDAR VISITA TÉCNICA EN CALENDARIO</span>
              </div>
              <div class="schedule-accordion-right">
                <span class="schedule-toggle-pill" id="clientScheduleTogglePill">
                  <i data-lucide="plus" style="width:12px; height:12px;"></i> Agendar
                </span>
                <i data-lucide="chevron-down" class="schedule-chevron"></i>
              </div>
            </div>

            <div class="schedule-accordion-body" id="clientScheduleBody">
              <div class="calendar-schedule-card">
                <div style="font-size:0.75rem; font-weight:700; color:#78350F; margin-bottom:8px; display:flex; align-items:center; gap:5px;">
                  <i data-lucide="calendar" style="width:14px; height:14px;"></i> Selecciona el día y hora para la nueva visita:
                </div>

                <div style="display:grid; grid-template-columns: 1fr 120px; gap:8px;">
                  <div>
                    <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Día en Calendario *</label>
                    <input type="date" id="drawerClientScheduleDate" class="schedule-date-input" value="" onchange="handleClientScheduleDateChange()">
                  </div>
                  <div>
                    <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Hora</label>
                    <input type="time" id="drawerClientScheduleTime" class="schedule-time-input" value="08:00" onchange="handleClientScheduleDateChange()">
                  </div>
                </div>

                <div class="quick-dates-row">
                  <span class="quick-date-label">Accesos rápidos:</span>
                  <button type="button" class="quick-date-pill" onclick="setQuickClientDate(0)">Hoy</button>
                  <button type="button" class="quick-date-pill" onclick="setQuickClientDate(1)">Mañana</button>
                  <button type="button" class="quick-date-pill" onclick="setQuickClientDate(3)">En 3 días</button>
                  <button type="button" class="quick-date-pill" onclick="setQuickClientDate(7)">En 1 semana</button>
                </div>

                <div style="margin-top:6px;">
                  <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Tipo de Operación Técnica</label>
                  <select id="drawerClientMeetingType" class="schedule-date-input" style="padding:6px 10px;" onchange="handleClientScheduleDateChange()">
                    <option value="Visita de Ejecución Técnica (Cuadrilla)">🛠️ Visita de ejecución técnica (Cuadrilla en sitio)</option>
                    <option value="Inspección y Diagnóstico Técnico">🚜 Inspección técnica y levantamiento de diagnóstico</option>
                    <option value="Auditoría y Certificación de Salubridad">📋 Auditoría y entrega de certificación oficial</option>
                    <option value="Mantenimiento Periódico Programado">🔄 Mantenimiento periódico o desinfección programada</option>
                  </select>
                </div>

                <div style="margin-top:8px;">
                  <label style="font-size:0.7rem; color:#64748B; margin-bottom:3px; display:block;">Nota o detalle de la visita (Opcional)</label>
                  <input type="text" id="drawerClientAppointmentNote" class="schedule-date-input" placeholder="Ej: Aplicar refuerzo de cebos en zona UAF">
                </div>

                <div style="margin-top:10px; display:flex; justify-content:flex-end;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="addEntityAppointmentFromDrawer('client', '${c.id}')" style="background:#D97706; border-color:#B45309;">
                    <i data-lucide="calendar-plus"></i> <span>Agendar Cita</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- HISTÓRICO DE CITAS / VISITAS AGENDADAS (CUADRITOS) -->
            <div id="drawerClientAppointmentsList" class="appointments-history-wrapper">
              ${renderDrawerAppointmentsHistoryHtml('client', c)}
            </div>
          </div>

          <!-- NOTAS TÉCNICAS / CUADRILLA -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="clipboard-list"></i> NOTAS TÉCNICAS PARA LA CUADRILLA:
            </div>
            <div class="notes-container">
              <textarea id="drawerClientNotes" class="drawer-textarea" rows="4" placeholder="Instrucciones para los técnicos: permisos de ingreso, EPP requeridos, persona que recibe en portería...">${c.notes || ''}</textarea>
            </div>
          </div>
        </div>

        <!-- COLUMNA DERECHA: DATOS DE FACTURACIÓN Y DIRECCIÓN -->
        <div class="drawer-col-stack">
          <!-- DATOS DE FACTURACIÓN -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="file-check"></i> DATOS COMERCIALES & FACTURACIÓN:
            </div>
            <div class="drawer-fields-grid">
              <div class="drawer-input-group">
                <label>Valor Contratado</label>
                <input type="text" id="drawerClientValue" value="${c.contractedValue}">
              </div>
              <div class="drawer-input-group">
                <label>NIT / Cédula</label>
                <input type="text" id="drawerClientNit" value="${c.nit}">
              </div>
              <div class="drawer-input-group" style="grid-column: span 2;">
                <label>Servicio Contratado</label>
                <input type="text" id="drawerClientService" value="${c.service}">
              </div>
            </div>
          </div>

          <!-- UBICACIÓN Y RESUMEN DE PROGRAMACIÓN -->
          <div class="drawer-section-card">
            <div class="drawer-section-title">
              <i data-lucide="map-pin"></i> UBICACIÓN Y PROGRAMACIÓN:
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
              <div class="drawer-input-group">
                <label>Dirección física de ejecución</label>
                <input type="text" id="drawerClientAddress" value="${escapeHtml(c.address)}">
              </div>
              <div class="drawer-input-group">
                <label>Resumen de la Programación / Estado del Servicio</label>
                <input type="text" id="drawerClientLastService" value="${escapeHtml(c.lastServiceDate)}" placeholder="Ej: Visita programada para el Jueves 24 de Octubre, 8:00 AM">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- FOOTER DEL DRAWER -->
    <div class="drawer-footer">
      <button class="btn btn-danger-outline" onclick="deleteClient('${c.id}')" title="Eliminar cliente">
        <i data-lucide="trash-2"></i>
        <span>Eliminar Cliente</span>
      </button>

      <div style="display:flex; align-items:center; gap:8px;">
        <button class="btn btn-download-quote" onclick="downloadQuotedWork('${c.id}')" title="Descargar orden técnica en PDF (sin precios)">
          <i data-lucide="file-down"></i>
          <span>Descargar Trabajo Cotizado</span>
        </button>

        <button class="btn btn-finish" onclick="finishClientFromDrawer('${c.id}')" title="Marcar servicio como finalizado">
          <i data-lucide="check-check"></i>
          <span>Finalizar Servicio</span>
        </button>

        <button class="btn btn-primary" onclick="saveClientDrawerChanges('${c.id}')">
          <i data-lucide="save"></i>
          <span>Guardar Cambios</span>
        </button>
      </div>
    </div>
  `;

  openDrawer();
  if (window.lucide) window.lucide.createIcons();
};

window.setClientStatusInDrawer = function(status, ev) {
  drawerActiveClientStatus = status;
  const buttons = document.querySelectorAll('.status-choice-btn');
  buttons.forEach(btn => btn.classList.remove('selected'));
  if (ev && ev.currentTarget) {
    ev.currentTarget.classList.add('selected');
  }
  showToast('Estado operativo seleccionado. Pulsa "Guardar Cambios".');
};

window.saveClientDrawerChanges = function(clientId) {
  const c = clients.find(item => item.id === clientId);
  if (!c) return;

  if (drawerActiveClientStatus) {
    c.operationalStatus = drawerActiveClientStatus;
  }

  c.lastServiceDate = document.getElementById('drawerClientLastService').value.trim() || c.lastServiceDate;
  c.address = document.getElementById('drawerClientAddress').value.trim() || c.address;
  c.notes = document.getElementById('drawerClientNotes').value.trim();
  c.contractedValue = document.getElementById('drawerClientValue').value.trim() || c.contractedValue;
  c.nit = document.getElementById('drawerClientNit').value.trim() || c.nit;
  c.service = document.getElementById('drawerClientService').value.trim() || c.service;

  // Si el usuario seleccionó una fecha en el formulario de visitas y no pulsó "Agendar Cita", agendarla automáticamente
  const schedDateInput = document.getElementById('drawerClientScheduleDate');
  if (schedDateInput && schedDateInput.value) {
    addEntityAppointmentFromDrawer('client', c.id, true);
  }

  saveClientsToStorage();
  renderClients();
  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('clients', c.id, c);
  }
  renderCalendar();
  updateCounters();
  closeDrawer();
  showToast(`Cliente "${c.company}" actualizado.`);
};

// ===================================================================
// CONTROL DE APERTURA / CIERRE DEL DRAWER
// ===================================================================

function openDrawer() {
  const drawer = document.getElementById('detailDrawer');
  const backdrop = document.getElementById('drawerBackdrop');
  if (drawer && backdrop) {
    backdrop.classList.add('show');
    drawer.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}

window.closeDrawer = function() {
  const drawer = document.getElementById('detailDrawer');
  const backdrop = document.getElementById('drawerBackdrop');
  if (drawer && backdrop) {
    drawer.classList.remove('open');
    backdrop.classList.remove('show');
    document.body.style.overflow = '';
  }
  currentDrawerEntity = null;
};

function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeNewProspectModal();
      closeServiceModal();
      closeManageStatusesModal();
      closeQuotedWorkModal();
      closeProspectQuoteModal();
      closeProspectQuotePdfModal();
      closeDeleteConfirmModal();
    }
  });
}

// ===================================================================
// LÓGICA DE CONVERSIÓN: DE PROSPECTO A CLIENTE
// ===================================================================

window.convertToClient = function(prospectId) {
  const index = prospects.findIndex(p => p.id === prospectId);
  if (index === -1) return;

  const prospect = prospects[index];

  const pServices = (Array.isArray(prospect.services) && prospect.services.length > 0)
    ? prospect.services
    : (prospect.service ? [prospect.service] : []);

  const newClient = {
    id: `C-${Date.now().toString().slice(-4)}`,
    company: prospect.company,
    nit: 'Pendiente NIT (Registrar)',
    contactPerson: prospect.contactPerson,
    phone: prospect.phone,
    email: prospect.email || '',
    service: pServices.join(' • ') || prospect.service || 'Por definir',
    services: pServices,
    contractedValue: prospect.estimatedValue,
    operationalStatus: 'por_programar',
    address: 'Dirección a confirmar',
    lastServiceDate: '¡Cotización aceptada hoy! Coordinar visita técnica',
    notes: prospect.notes || 'Cliente proveniente del embudo de ventas.'
  };

  prospects.splice(index, 1);
  clients.unshift(newClient);

  saveProspectsToStorage();
  saveClientsToStorage();

  if (window.firebaseSync) {
    window.firebaseSync.deleteDoc('prospects', prospectId);
    window.firebaseSync.saveDoc('clients', newClient.id, newClient);
  }

  renderProspects();
  renderClients();
  updateCounters();

  showToast(`¡Excelente! ${newClient.company} ha sido convertido a Cliente Oficial.`);
};

// ===================================================================
// SISTEMA DE ELIMINACIÓN Y PAPELERA DE RECICLAJE
// ===================================================================

let pendingDeleteEntity = null; // { type: 'prospect'|'client'|'finished-client', id, entity, typeLabel }

window.promptDeleteEntity = function(type, id) {
  let entity = null;
  let typeLabel = '';

  if (type === 'prospect') {
    entity = prospects.find(p => p.id === id);
    typeLabel = 'Prospecto';
  } else if (type === 'client') {
    entity = clients.find(c => c.id === id);
    typeLabel = 'Cliente';
  } else if (type === 'finished-client') {
    entity = finishedClients.find(fc => fc.id === id);
    typeLabel = 'Cliente Finalizado';
  }

  if (!entity) return;

  pendingDeleteEntity = { type, id, entity, typeLabel };

  const modal = document.getElementById('deleteConfirmModal');
  if (modal) {
    const titleEl = document.getElementById('deleteConfirmTitle');
    const msgEl = document.getElementById('deleteConfirmMessage');
    if (titleEl) titleEl.textContent = `¿Eliminar ${typeLabel}?`;
    if (msgEl) {
      msgEl.innerHTML = `¿Deseas enviar a <strong>${escapeHtml(entity.company)}</strong> a la <strong>Papelera</strong> para poder recuperarlo cuando quieras?<br><br>Si eliges <em>"Eliminar Definitivamente"</em>, el registro se borrará permanentemente del sistema.`;
    }
    modal.classList.add('show');
    if (window.lucide) window.lucide.createIcons();
  } else {
    // Si no está disponible el modal, fallback interactivo
    const sendTrash = confirm(`¿Deseas enviar a "${entity.company}" (${typeLabel}) a la Papelera de Reciclaje?\n\n• Pulsa ACEPTAR para mover a la Papelera.\n• Pulsa CANCELAR si deseas eliminarlo definitivamente.`);
    if (sendTrash) {
      executeSendToTrash();
    } else {
      const permanent = confirm(`¿Confirmas que deseas eliminar DEFINITIVAMENTE a "${entity.company}" del sistema?\n\nEsta acción no se puede deshacer.`);
      if (permanent) {
        executePermanentDelete();
      }
    }
  }
};

window.closeDeleteConfirmModal = function() {
  const modal = document.getElementById('deleteConfirmModal');
  if (modal) modal.classList.remove('show');
  pendingDeleteEntity = null;
};

window.handleConfirmSendToTrash = function() {
  executeSendToTrash();
  closeDeleteConfirmModal();
};

window.handleConfirmDeletePermanent = function() {
  if (!pendingDeleteEntity) return;
  const comp = pendingDeleteEntity.entity.company;
  if (!confirm(`¿Confirmas que deseas eliminar DEFINITIVAMENTE a "${comp}" del sistema?\n\nEsta acción no se puede deshacer.`)) {
    return;
  }
  executePermanentDelete();
  closeDeleteConfirmModal();
};

function removeEntityFromOrigin(type, id) {
  if (type === 'prospect') {
    prospects = prospects.filter(p => p.id !== id);
    saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.deleteDoc('prospects', id);
  } else if (type === 'client') {
    clients = clients.filter(c => c.id !== id);
    saveClientsToStorage();
    if (window.firebaseSync) window.firebaseSync.deleteDoc('clients', id);
  } else if (type === 'finished-client') {
    finishedClients = finishedClients.filter(fc => fc.id !== id);
    saveFinishedClients();
    if (window.firebaseSync) window.firebaseSync.deleteDoc('finished_clients', id);
  }

  // Si hay citas agendadas asociadas al registro, retirarlas
  if (typeof appointments !== 'undefined') {
    const aptIndex = appointments.findIndex(a => a.entityId === id);
    if (aptIndex !== -1) {
      const apt = appointments[aptIndex];
      appointments.splice(aptIndex, 1);
      saveAppointments();
      if (window.firebaseSync) window.firebaseSync.deleteDoc('appointments', apt.id);
      renderCalendar();
    }
  }
}

function executeSendToTrash() {
  if (!pendingDeleteEntity) return;
  const { type, id, entity, typeLabel } = pendingDeleteEntity;

  removeEntityFromOrigin(type, id);

  const trashItem = {
    id: `TRASH-${Date.now().toString().slice(-6)}-${id}`,
    originalId: id,
    originalType: type,
    originalTypeLabel: typeLabel,
    company: entity.company,
    contactPerson: entity.contactPerson || '',
    phone: entity.phone || '',
    email: entity.email || '',
    service: entity.service || (Array.isArray(entity.services) ? entity.services.join(' • ') : ''),
    services: entity.services || [],
    deletedAt: new Date().toISOString(),
    deletedDateFormatted: new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    entityData: JSON.parse(JSON.stringify(entity))
  };

  trashItems.unshift(trashItem);
  saveTrashToStorage();

  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('trash', trashItem.id, trashItem);
  }

  if (currentDrawerEntity && currentDrawerEntity.id === id) {
    closeDrawer();
  }

  renderProspects();
  renderClients();
  renderFinishedClients();
  renderTrash();
  updateCounters();

  showToast(`"${entity.company}" movido a la Papelera.`);
}

function executePermanentDelete() {
  if (!pendingDeleteEntity) return;
  const { type, id, entity } = pendingDeleteEntity;

  removeEntityFromOrigin(type, id);

  if (currentDrawerEntity && currentDrawerEntity.id === id) {
    closeDrawer();
  }

  renderProspects();
  renderClients();
  renderFinishedClients();
  updateCounters();

  showToast(`"${entity.company}" eliminado definitivamente.`);
}

window.deleteProspect = function(prospectId) {
  promptDeleteEntity('prospect', prospectId);
};

window.deleteClient = function(clientId) {
  promptDeleteEntity('client', clientId);
};

window.deleteFinishedClient = function(finishedClientId) {
  promptDeleteEntity('finished-client', finishedClientId);
};

// ===================================================================
// GESTIÓN DEL MÓDULO PAPELERA (RESTAURAR Y VACIAR)
// ===================================================================

window.filterTrash = function(filterVal, ev) {
  activeTrashFilter = filterVal;
  const tabs = document.querySelectorAll('#trashFilterTabs .filter-tab');
  tabs.forEach(t => t.classList.remove('active'));
  if (ev && ev.currentTarget) {
    ev.currentTarget.classList.add('active');
  }
  renderTrash();
};

window.renderTrash = function() {
  const container = document.getElementById('trashListContainer');
  if (!container) return;

  const searchQuery = (document.getElementById('searchTrashInput')?.value || '').toLowerCase().trim();

  const filtered = trashItems.filter(item => {
    const matchesFilter = (activeTrashFilter === 'all') || (item.originalType === activeTrashFilter);
    const matchesSearch = !searchQuery ||
      item.company.toLowerCase().includes(searchQuery) ||
      (item.contactPerson && item.contactPerson.toLowerCase().includes(searchQuery)) ||
      item.originalTypeLabel.toLowerCase().includes(searchQuery);
    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-list-state">
        <i data-lucide="trash-2"></i>
        <h3>La papelera está vacía</h3>
        <p>Cuando elimines prospectos o clientes y elijas enviarlos a la papelera, aparecerán aquí para que puedas recuperarlos cuando los necesites.</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = filtered.map(t => {
    let typeBadge = '';
    let avatarClass = '';
    if (t.originalType === 'prospect') {
      typeBadge = '<span class="badge badge-amber">Prospecto</span>';
      avatarClass = '';
    } else if (t.originalType === 'client') {
      typeBadge = '<span class="badge badge-emerald">Cliente Oficial</span>';
      avatarClass = 'client-avatar';
    } else {
      typeBadge = '<span class="badge badge-purple">Cliente Finalizado</span>';
      avatarClass = 'finished-avatar';
    }

    return `
      <div class="list-item-card" style="opacity: 0.95;">
        <!-- Col 1: Datos de la Empresa -->
        <div class="item-main-info">
          <div class="item-avatar ${avatarClass}">${escapeHtml((t.company || 'XX').substring(0, 2).toUpperCase())}</div>
          <div class="item-titles">
            <h3 class="item-name" title="${escapeHtml(t.company)}">
              ${escapeHtml(t.company)}
            </h3>
            <div class="item-contact">
              <i data-lucide="user"></i>
              <span>${escapeHtml(t.contactPerson || 'Sin contacto')}</span>
            </div>
            ${t.phone ? `
              <div class="item-contact">
                <i data-lucide="phone"></i>
                <span>${escapeHtml(t.phone)}</span>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Col 2: Tipo Original & Servicios -->
        <div class="item-service-col">
          <div style="margin-bottom: 4px;">
            ${typeBadge}
          </div>
          <span class="service-title" style="font-size:0.75rem; color:#64748B;">
            ${escapeHtml(t.service || 'Sin servicio registrado')}
          </span>
        </div>

        <!-- Col 3: Fecha de Eliminación -->
        <div class="item-status-col">
          <div class="next-action-text" style="color: #94A3B8;">
            <i data-lucide="clock"></i>
            <span>Eliminado: ${escapeHtml(t.deletedDateFormatted || 'Reciente')}</span>
          </div>
        </div>

        <!-- Col 4: Acciones -->
        <div class="item-actions-col">
          <button class="btn btn-sm btn-restore" onclick="restoreFromTrash('${t.id}')" title="Restaurar a su módulo original">
            <i data-lucide="rotate-ccw"></i>
            <span>Restaurar</span>
          </button>
          <button class="icon-action-btn delete-btn" onclick="permanentDeleteFromTrash('${t.id}')" title="Eliminar definitivamente del sistema">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
};

window.restoreFromTrash = function(trashId) {
  const index = trashItems.findIndex(t => t.id === trashId);
  if (index === -1) return;

  const item = trashItems[index];
  const restoredData = item.entityData;

  if (item.originalType === 'prospect') {
    prospects.unshift(restoredData);
    saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('prospects', restoredData.id, restoredData);
    renderProspects();
  } else if (item.originalType === 'client') {
    clients.unshift(restoredData);
    saveClientsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('clients', restoredData.id, restoredData);
    renderClients();
  } else if (item.originalType === 'finished-client') {
    finishedClients.unshift(restoredData);
    saveFinishedClients();
    if (window.firebaseSync) window.firebaseSync.saveDoc('finished_clients', restoredData.id, restoredData);
    renderFinishedClients();
  }

  trashItems.splice(index, 1);
  saveTrashToStorage();
  if (window.firebaseSync) window.firebaseSync.deleteDoc('trash', trashId);

  renderTrash();
  updateCounters();

  showToast(`✓ "${item.company}" restaurado a ${item.originalTypeLabel}.`);
};

window.permanentDeleteFromTrash = function(trashId) {
  const item = trashItems.find(t => t.id === trashId);
  if (!item) return;

  if (!confirm(`¿Estás seguro de que deseas eliminar DEFINITIVAMENTE a "${item.company}" de la Papelera? Esta acción no se puede deshacer.`)) {
    return;
  }

  trashItems = trashItems.filter(t => t.id !== trashId);
  saveTrashToStorage();
  if (window.firebaseSync) window.firebaseSync.deleteDoc('trash', trashId);

  renderTrash();
  updateCounters();

  showToast(`"${item.company}" eliminado permanentemente.`);
};

window.emptyTrash = function() {
  if (trashItems.length === 0) {
    showToast('La papelera ya está vacía.');
    return;
  }

  if (!confirm(`¿Deseas vaciar la papelera? Se eliminarán ${trashItems.length} registro(s) de forma permanente.`)) {
    return;
  }

  if (window.firebaseSync) {
    trashItems.forEach(t => {
      window.firebaseSync.deleteDoc('trash', t.id);
    });
  }

  trashItems = [];
  saveTrashToStorage();

  renderTrash();
  updateCounters();

  showToast('Papelera vaciada completamente.');
};

// ===================================================================
// CONTROL DE FILTROS POR PESTAÑAS (DINÁMICO)
// ===================================================================

function renderProspectFilterTabs() {
  const container = document.getElementById('prospectFilterTabs');
  if (!container) return;

  const totalCount = prospects.length;

  let html = `
    <button class="filter-tab ${activeProspectFilter === 'all' ? 'active' : ''}" data-filter="all" onclick="setProspectFilter('all')">
      <span>Todos</span>
      <span class="tab-count" id="count-prospect-all">${totalCount}</span>
    </button>
  `;

  prospectStatuses.forEach(st => {
    const cfg = getStatusConfig(st.id);
    const count = prospects.filter(p => p.status === st.id).length;
    html += `
      <button class="filter-tab ${activeProspectFilter === st.id ? 'active' : ''}" data-filter="${st.id}" onclick="setProspectFilter('${st.id}')">
        <span class="status-indicator-dot ${cfg.dotClass}"></span>
        <span>${cfg.emoji} ${escapeHtml(st.name)}</span>
        <span class="tab-count" id="count-prospect-${st.id}">${count}</span>
      </button>
    `;
  });

  container.innerHTML = html;
}

window.setProspectFilter = function(filterKey) {
  activeProspectFilter = filterKey;
  const tabs = document.querySelectorAll('#prospectFilterTabs .filter-tab');
  tabs.forEach(t => {
    if (t.getAttribute('data-filter') === filterKey) {
      t.classList.add('active');
    } else {
      t.classList.remove('active');
    }
  });
  renderProspects();
};

function initFilterTabs() {
  const clientTabs = document.querySelectorAll('#clientFilterTabs .filter-tab');
  clientTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      clientTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeClientFilter = tab.getAttribute('data-client-filter') || 'all';
      renderClients();
    });
  });
}

window.filterProspects = function() {
  renderProspects();
};

window.filterClients = function() {
  renderClients();
};

// ===================================================================
// ACTUALIZACIÓN DE CONTADORES
// ===================================================================

function updateCounters() {
  const totalProspects = prospects.length;
  const elAll = document.getElementById('count-prospect-all');
  if (elAll) elAll.textContent = totalProspects;

  prospectStatuses.forEach(st => {
    const el = document.getElementById(`count-prospect-${st.id}`);
    if (el) {
      el.textContent = prospects.filter(p => p.status === st.id).length;
    }
  });

  const sidebarProspectsBadge = document.getElementById('prospectsBadgeCount');
  const dashProspectsCount = document.getElementById('dashProspectsCount');
  if (sidebarProspectsBadge) sidebarProspectsBadge.textContent = totalProspects;
  if (dashProspectsCount) dashProspectsCount.textContent = totalProspects;

  const totalClients = clients.length;
  const porProgramar = clients.filter(c => c.operationalStatus === 'por_programar').length;
  const enEjecucion = clients.filter(c => c.operationalStatus === 'en_ejecucion').length;
  const porFacturar = clients.filter(c => c.operationalStatus === 'por_facturar').length;

  const elClientAll = document.getElementById('count-client-all');
  const elClientVisita = document.getElementById('count-client-visita');
  const elClientEjecucion = document.getElementById('count-client-ejecucion');
  const elClientFacturar = document.getElementById('count-client-facturar');

  if (elClientAll) elClientAll.textContent = totalClients;
  if (elClientVisita) elClientVisita.textContent = porProgramar;
  if (elClientEjecucion) elClientEjecucion.textContent = enEjecucion;
  if (elClientFacturar) elClientFacturar.textContent = porFacturar;

  const sidebarClientsBadge = document.getElementById('clientsBadgeCount');
  const dashClientsCount = document.getElementById('dashClientsCount');
  if (sidebarClientsBadge) sidebarClientsBadge.textContent = totalClients;
  if (dashClientsCount) dashClientsCount.textContent = totalClients;

  const totalFinished = finishedClients.length;
  const elFinishedCount = document.getElementById('count-finished-all');
  const sidebarFinishedBadge = document.getElementById('finishedClientsBadgeCount');

  if (elFinishedCount) elFinishedCount.textContent = totalFinished;
  if (sidebarFinishedBadge) sidebarFinishedBadge.textContent = totalFinished;

  // Agenda y Reuniones
  const totalCal = (typeof appointments !== 'undefined') ? appointments.length : 0;
  const prospectCal = (typeof appointments !== 'undefined') ? appointments.filter(a => a.entityType === 'prospect').length : 0;
  const clientCal = (typeof appointments !== 'undefined') ? appointments.filter(a => a.entityType === 'client').length : 0;

  const calBadgeEl = document.getElementById('calendarBadgeCount');
  if (calBadgeEl) calBadgeEl.textContent = `${totalCal} ${totalCal === 1 ? 'Cita' : 'Citas'}`;

  const cAll = document.getElementById('count-cal-all');
  if (cAll) cAll.textContent = totalCal;
  const cPros = document.getElementById('count-cal-prospects');
  if (cPros) cPros.textContent = prospectCal;
  const cCli = document.getElementById('count-cal-clients');
  if (cCli) cCli.textContent = clientCal;

  // Papelera de Reciclaje
  const totalTrash = (typeof trashItems !== 'undefined') ? trashItems.length : 0;
  const sidebarTrashBadge = document.getElementById('trashBadgeCount');
  if (sidebarTrashBadge) {
    sidebarTrashBadge.textContent = totalTrash;
    sidebarTrashBadge.style.display = totalTrash > 0 ? 'inline-block' : 'none';
  }
  const elTrashAll = document.getElementById('count-trash-all');
  if (elTrashAll) elTrashAll.textContent = totalTrash;
  const elTrashPros = document.getElementById('count-trash-prospect');
  if (elTrashPros) elTrashPros.textContent = (typeof trashItems !== 'undefined') ? trashItems.filter(t => t.originalType === 'prospect').length : 0;
  const elTrashCli = document.getElementById('count-trash-client');
  if (elTrashCli) elTrashCli.textContent = (typeof trashItems !== 'undefined') ? trashItems.filter(t => t.originalType === 'client').length : 0;
  const elTrashFin = document.getElementById('count-trash-finished');
  if (elTrashFin) elTrashFin.textContent = (typeof trashItems !== 'undefined') ? trashItems.filter(t => t.originalType === 'finished-client').length : 0;

  updateDashboardKpis();
}

// ===================================================================
// NAVEGACIÓN Y CAMBIO DE PESTAÑAS (TABS)
// ===================================================================

function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = item.getAttribute('data-tab');
      if (tabId) {
        switchTab(tabId);
      }
    });
  });

  const currentHash = window.location.hash.replace('#', '');
  if (currentHash && document.getElementById(`view-${currentHash}`)) {
    switchTab(currentHash);
  } else {
    switchTab('dashboard');
  }
}

window.switchTab = function(tabId) {
  const views = document.querySelectorAll('.tab-view');
  views.forEach(v => v.classList.remove('active'));

  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => item.classList.remove('active'));

  const targetView = document.getElementById(`view-${tabId}`);
  if (targetView) targetView.classList.add('active');

  const targetNavItem = document.getElementById(`nav-${tabId}`) || document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (targetNavItem) targetNavItem.classList.add('active');

  const titleEl = document.getElementById('currentSectionTitle');
  if (titleEl && TITLES_MAP[tabId]) {
    titleEl.textContent = TITLES_MAP[tabId];
  }

  window.history.replaceState(null, '', `#${tabId}`);

  if (tabId === 'quotes') {
    renderCatalogServices();
  } else if (tabId === 'calendar') {
    renderCalendar();
  } else if (tabId === 'dashboard') {
    updateDashboardKpis();
    setTimeout(() => {
      initDashboardCharts();
    }, 60);
  }

  if (window.lucide) window.lucide.createIcons();

  const sidebar = document.getElementById('sidebar');
  if (sidebar && sidebar.classList.contains('mobile-open')) {
    sidebar.classList.remove('mobile-open');
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ===================================================================
// MODAL: NUEVO PROSPECTO
// ===================================================================

window.openNewProspectModal = function() {
  const modal = document.getElementById('newProspectModal');
  if (modal) {
    document.getElementById('newProspectForm')?.reset();
    populateProspectStatusDropdowns();
    modal.classList.add('show');
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => {
      document.getElementById('prospectName')?.focus();
    }, 50);
  }
};

window.closeNewProspectModal = function() {
  const modal = document.getElementById('newProspectModal');
  if (modal) {
    modal.classList.remove('show');
    document.getElementById('newProspectForm')?.reset();
  }
};

window.handleSaveProspect = function(e) {
  e.preventDefault();

  const name = document.getElementById('prospectName').value.trim();
  const company = document.getElementById('prospectCompany').value.trim();
  const phone = document.getElementById('prospectPhone').value.trim();
  const email = document.getElementById('prospectEmail') ? document.getElementById('prospectEmail').value.trim() : '';
  const status = document.getElementById('prospectStatus').value;

  // Valor estimado queda por definir inicialmente
  const estimatedValue = 'Por definir';

  const nextAction = 'Primer contacto pendiente';
  const notes = '';

  const newProspect = {
    id: `P-${Date.now().toString().slice(-4)}`,
    company: company,
    contactPerson: name,
    phone: phone,
    email: email,
    service: 'Por definir',
    services: [],
    status: status,
    nextAction: nextAction,
    estimatedValue: estimatedValue,
    notes: notes
  };

  prospects.unshift(newProspect);
  saveProspectsToStorage();

  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('prospects', newProspect.id, newProspect);
  }

  renderProspects();
  updateCounters();
  closeNewProspectModal();

  showToast(`Prospecto "${company}" registrado exitosamente.`);
};

// ===================================================================
// GESTIÓN DE NOTIFICACIONES (BOTÓN ENTERADO & ALERTAS)
// ===================================================================

window.dismissNotification = function(notifId, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  const el = document.getElementById(notifId);
  if (el) {
    el.style.transition = 'all 0.25s ease-out';
    el.style.opacity = '0';
    el.style.transform = 'translateX(25px)';
    setTimeout(() => {
      el.remove();
      updateNotificationsCount();
    }, 250);
  }
};

function updateNotificationsCount() {
  const notifList = document.getElementById('notificationsList');
  const items = notifList ? notifList.querySelectorAll('.notification-item') : [];
  const count = items.length;

  const badgeTop = document.querySelector('.notification-badge-count');
  const pulseDot = document.querySelector('.notification-pulse');
  const panelBadge = document.getElementById('notifPanelBadge');

  if (badgeTop) {
    badgeTop.textContent = count;
    badgeTop.style.display = count > 0 ? 'inline-block' : 'none';
  }
  if (pulseDot) {
    pulseDot.style.display = count > 0 ? 'block' : 'none';
  }
  if (panelBadge) {
    panelBadge.textContent = count > 0 ? `${count} ${count === 1 ? 'Alerta' : 'Alertas'}` : 'Sin alertas';
    panelBadge.className = count > 0 ? 'badge badge-amber' : 'badge badge-emerald';
  }

  if (count === 0 && notifList) {
    notifList.innerHTML = `
      <div style="padding: 24px 16px; text-align: center; color: #64748B;">
        <i data-lucide="check-check" style="width: 32px; height: 32px; color: #10B981; margin: 0 auto 8px auto; display: block;"></i>
        <strong style="display: block; color: #0F172A; font-size: 0.88rem; margin-bottom: 4px;">¡Estás al día!</strong>
        <p style="font-size: 0.76rem; margin: 0;">No tienes recordatorios ni alertas pendientes por atender.</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
  }
}

// ===================================================================
// DASHBOARD EJECUTIVO: KPIS & GRÁFICOS (CHART.JS)
// ===================================================================

let chartFunnelInstance = null;
let chartDemandInstance = null;

function updateDashboardKpis() {
  const elProspectsCount = document.getElementById('kpiProspectsCount');
  const elProspectsValue = document.getElementById('kpiProspectsValue');
  const elClientsCount = document.getElementById('kpiClientsCount');
  const elFinishedCount = document.getElementById('kpiFinishedCount');
  const elConversionRate = document.getElementById('kpiConversionRate');
  const elServicesCount = document.getElementById('kpiServicesCount');

  if (!elProspectsCount) return;

  const totalProspects = prospects.length;
  const totalClients = clients.length;
  const totalFinished = (typeof finishedClients !== 'undefined') ? finishedClients.length : 0;
  const totalServices = (typeof servicesCatalog !== 'undefined') ? servicesCatalog.length : 0;

  // Suma de valor estimado en prospectos
  let totalEstimated = 0;
  prospects.forEach(p => {
    totalEstimated += parseCurrency(p.estimatedValue);
  });

  // Tasa de conversión: (Clientes activos + finalizados) / total acumulado
  const totalOpps = totalProspects + totalClients + totalFinished;
  const conversionRate = totalOpps > 0 ? Math.round(((totalClients + totalFinished) / totalOpps) * 100) : 0;

  elProspectsCount.textContent = totalProspects;
  if (elProspectsValue) {
    elProspectsValue.textContent = totalEstimated > 0 ? formatCurrency(totalEstimated) : 'En proceso';
  }
  if (elClientsCount) elClientsCount.textContent = totalClients;
  if (elFinishedCount) elFinishedCount.textContent = totalFinished;
  if (elConversionRate) elConversionRate.textContent = `${conversionRate}%`;
  if (elServicesCount) elServicesCount.textContent = totalServices;
}

window.initDashboardCharts = function() {
  if (typeof Chart === 'undefined') {
    return;
  }

  // 1. Embudo Comercial de Prospectos
  const canvasFunnel = document.getElementById('chartProspectsFunnel');
  if (canvasFunnel) {
    if (chartFunnelInstance) {
      chartFunnelInstance.destroy();
      chartFunnelInstance = null;
    }

    const COLOR_HEX_MAP = {
      gray: '#94A3B8',
      blue: '#3B82F6',
      amber: '#F59E0B',
      orange: '#F97316',
      emerald: '#10B981',
      purple: '#8B5CF6',
      red: '#EF4444'
    };

    const statusMap = {};
    if (typeof prospectStatuses !== 'undefined' && Array.isArray(prospectStatuses)) {
      prospectStatuses.forEach(st => {
        statusMap[st.id] = { name: st.name, count: 0, color: st.color };
      });
    }

    prospects.forEach(p => {
      if (statusMap[p.status]) {
        statusMap[p.status].count++;
      } else {
        if (!statusMap[p.status]) {
          statusMap[p.status] = { name: p.status, count: 0, color: 'gray' };
        }
        statusMap[p.status].count++;
      }
    });

    const labels = [];
    const counts = [];
    const bgColors = [];

    Object.values(statusMap).forEach(item => {
      labels.push(item.name);
      counts.push(item.count);
      bgColors.push(COLOR_HEX_MAP[item.color] || '#059669');
    });

    try {
      const ctxFunnel = canvasFunnel.getContext('2d');
      chartFunnelInstance = new Chart(ctxFunnel, {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: counts,
            backgroundColor: bgColors,
            borderColor: '#FFFFFF',
            borderWidth: 2,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                padding: 12,
                font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '600' },
                color: '#475569'
              }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  const total = context.dataset.data.reduce((a, b) => a + b, 0);
                  const val = context.raw || 0;
                  const pct = total > 0 ? Math.round((val / total) * 100) : 0;
                  return ` ${context.label}: ${val} prospectos (${pct}%)`;
                }
              }
            }
          },
          cutout: '62%'
        }
      });
    } catch (e) {
      console.error('Error al inicializar gráfico de embudo:', e);
    }
  }

  // 2. Demanda de Servicios Cotizados
  const canvasDemand = document.getElementById('chartServicesDemand');
  if (canvasDemand) {
    if (chartDemandInstance) {
      chartDemandInstance.destroy();
      chartDemandInstance = null;
    }

    const demandMap = {};
    if (typeof servicesCatalog !== 'undefined' && Array.isArray(servicesCatalog)) {
      servicesCatalog.forEach(s => {
        demandMap[s.title] = 0;
      });
    }

    function resolveCanonicalService(sName, catalog) {
      if (!sName || typeof sName !== 'string') return null;
      const trimmed = sName.trim();
      if (!trimmed) return null;

      // 1. Coincidencia exacta o insensible a mayúsculas
      const direct = catalog.find(s => s.title.toLowerCase() === trimmed.toLowerCase());
      if (direct) return direct.title;

      const lower = trimmed.toLowerCase();

      // 2. Mapeo heurístico a servicios oficiales de Ambisoluciones
      if (lower.includes('plaga') || lower.includes('fumiga') || lower.includes('desinfec') || lower.includes('piretroide')) {
        const match = catalog.find(s => s.title.toLowerCase().includes('plaga'));
        if (match) return match.title;
      }
      if (lower.includes('residuo') || lower.includes('respel') || lower.includes('basura') || lower.includes('recolec') || lower.includes('limpio')) {
        const match = catalog.find(s => s.title.toLowerCase().includes('residuo'));
        if (match) return match.title;
      }
      if (lower.includes('ambiental') || lower.includes('asesor') || lower.includes('consultor') || lower.includes('vertimiento') || lower.includes('auditor')) {
        const match = catalog.find(s => s.title.toLowerCase().includes('ambiental') || s.title.toLowerCase().includes('asesor'));
        if (match) return match.title;
      }

      // 3. Inclusión parcial
      const partial = catalog.find(s => s.title.toLowerCase().includes(lower) || lower.includes(s.title.toLowerCase()));
      if (partial) return partial.title;

      return null;
    }

    const registerServiceHits = (list) => {
      if (!Array.isArray(list)) return;
      list.forEach(item => {
        let rawTokens = [];
        if (Array.isArray(item.services) && item.services.length > 0) {
          rawTokens = item.services;
        } else if (item.service) {
          rawTokens = [item.service];
        }

        rawTokens.forEach(token => {
          if (!token || typeof token !== 'string') return;
          const parts = token.split(/[•&+,]/).map(p => p.trim()).filter(Boolean);
          parts.forEach(part => {
            const canonical = resolveCanonicalService(part, servicesCatalog);
            if (canonical && demandMap.hasOwnProperty(canonical)) {
              demandMap[canonical]++;
            }
          });
        });
      });
    };

    registerServiceHits(prospects);
    registerServiceHits(clients);
    if (typeof finishedClients !== 'undefined') {
      registerServiceHits(finishedClients);
    }

    const labels = Object.keys(demandMap).map(k => k.length > 28 ? k.substring(0, 26) + '...' : k);
    const dataVals = Object.values(demandMap);

    try {
      const ctxDemand = canvasDemand.getContext('2d');
      chartDemandInstance = new Chart(ctxDemand, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Servicios Cotizados / Contratados',
            data: dataVals,
            backgroundColor: '#059669',
            hoverBackgroundColor: '#10B981',
            borderRadius: 6,
            barThickness: 24
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: function(items) {
                  const idx = items[0].dataIndex;
                  return Object.keys(demandMap)[idx];
                },
                label: function(context) {
                  return ` ${context.raw} contrataciones o cotizaciones registradas`;
                }
              }
            }
          },
          scales: {
            x: {
              beginAtZero: true,
              ticks: {
                stepSize: 1,
                font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
                color: '#64748B'
              },
              grid: { color: '#F1F5F9' }
            },
            y: {
              ticks: {
                font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '600' },
                color: '#334155'
              },
              grid: { display: false }
            }
          }
        }
      });
    } catch (e) {
      console.error('Error al inicializar gráfico de demanda:', e);
    }
  }
};

// ===================================================================
// NOTIFICACIONES TOAST & CLOCK
// ===================================================================

function showToast(message) {
  const toast = document.getElementById('toastNotification');
  const msgEl = document.getElementById('toastMessage');
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 4000);
}

function initSidebarToggle() {
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('sidebarToggle');
  const mobileBtn = document.getElementById('mobileMenuBtn');

  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      const icon = toggleBtn.querySelector('i');
      if (icon) {
        if (sidebar.classList.contains('collapsed')) {
          icon.setAttribute('data-lucide', 'panel-left-open');
        } else {
          icon.setAttribute('data-lucide', 'panel-left-close');
        }
        if (window.lucide) window.lucide.createIcons();
      }
    });
  }

  if (mobileBtn && sidebar) {
    mobileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sidebar.classList.toggle('mobile-open');
    });
  }

  const notifBtn = document.getElementById('notificationsBtn');
  const notifPanel = document.getElementById('notificationsPanel');
  if (notifBtn && notifPanel) {
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notifPanel.classList.toggle('show');
    });
    document.addEventListener('click', (e) => {
      if (!notifPanel.contains(e.target) && e.target !== notifBtn) {
        notifPanel.classList.remove('show');
      }
    });
  }
}

// ===================================================================
// HELPERS Y GESTIÓN DINÁMICA DE COTIZACIONES / CATÁLOGO
// ===================================================================

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function parseCurrency(str) {
  if (!str) return 0;
  const numStr = String(str).replace(/[^\d]/g, '');
  return numStr ? parseInt(numStr, 10) : 0;
}

function formatCurrency(val) {
  if (!val || isNaN(val)) return '$ 0 COP';
  return '$ ' + Number(val).toLocaleString('es-CO') + ' COP';
}

function populateProspectServicesChecklist(containerId, countBadgeId, valueInputId, selectedServices = []) {
  const container = document.getElementById(containerId);
  const badge = document.getElementById(countBadgeId);
  const valueInput = valueInputId ? document.getElementById(valueInputId) : null;
  if (!container) return;

  if (!servicesCatalog || servicesCatalog.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 12px; text-align: center; color: #64748B; font-size: 0.8rem;">
        No hay servicios creados en el catálogo. Ve a la sección "Catálogo & Cotizador" para agregar servicios.
      </div>
    `;
    return;
  }

  container.innerHTML = servicesCatalog.map(s => {
    const isChecked = selectedServices.some(sel => sel.trim().toLowerCase() === s.title.trim().toLowerCase());
    const isProspectModal = containerId === 'prospectServicesList';
    return `
      <label class="service-checkbox-card ${isChecked ? 'selected' : ''}">
        <input type="checkbox" name="${containerId}_service" value="${escapeHtml(s.title)}" data-price="${escapeHtml(s.price)}" ${isChecked ? 'checked' : ''}>
        <div class="service-checkbox-info">
          <div class="service-checkbox-title" title="${escapeHtml(s.title)}">${escapeHtml(s.title)}</div>
          <div class="service-checkbox-meta">
            ${!isProspectModal ? `<span class="service-checkbox-price">${escapeHtml(s.price)}</span>` : ''}
            <span class="service-checkbox-tag">${escapeHtml(s.category)}</span>
          </div>
        </div>
      </label>
    `;
  }).join('');

  const checkboxes = container.querySelectorAll(`input[name="${containerId}_service"]`);

  function updateChecklistState(isInitial = false) {
    let count = 0;
    let sum = 0;
    checkboxes.forEach(cb => {
      const card = cb.closest('.service-checkbox-card');
      if (cb.checked) {
        count++;
        if (card) card.classList.add('selected');
        sum += parseCurrency(cb.getAttribute('data-price'));
      } else {
        if (card) card.classList.remove('selected');
      }
    });

    if (badge) {
      badge.textContent = `${count} ${count === 1 ? 'servicio' : 'servicios'} seleccionado${count === 1 ? '' : 's'}`;
      if (count > 0) {
        badge.style.background = '#ECFDF5';
        badge.style.color = '#065F46';
        badge.style.borderColor = '#A7F3D0';
      } else {
        badge.style.background = '#F1F5F9';
        badge.style.color = '#64748B';
        badge.style.borderColor = '#E2E8F0';
      }
    }

    if (valueInput && (!isInitial || !valueInput.value || valueInput.value === 'Por definir' || valueInput.value === '$ 0 COP')) {
      if (sum > 0) {
        valueInput.value = formatCurrency(sum);
      }
    }
  }

  checkboxes.forEach(cb => {
    cb.addEventListener('change', () => updateChecklistState(false));
  });

  updateChecklistState(true);
}

function renderCatalogServices() {
  const container = document.getElementById('catalogServicesGrid');
  if (!container) return;

  if (servicesCatalog.length === 0) {
    container.innerHTML = `
      <div class="catalog-empty-state">
        <i data-lucide="file-question"></i>
        <h3>No hay servicios registrados en el catálogo</h3>
        <p>Haz clic en el botón <strong>"+ Agregar Servicio / Cotización"</strong> para registrar el primero con sus especificaciones y precio.</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = servicesCatalog.map(s => {
    let iconBgClass = 'bg-emerald-soft';
    let badgeClass = 'badge-emerald';

    if (s.theme === 'amber') {
      iconBgClass = 'bg-amber-soft';
      badgeClass = 'badge-amber';
    } else if (s.theme === 'blue') {
      iconBgClass = 'bg-blue-soft';
      badgeClass = 'badge-primary';
    } else if (s.theme === 'purple') {
      iconBgClass = 'bg-purple-soft';
      badgeClass = 'badge-purple';
    }

    return `
      <div class="catalog-card" id="catalog-card-${s.id}">
        <div>
          <div class="catalog-header-top">
            <div class="catalog-header">
              <div class="catalog-icon ${iconBgClass}">
                <i data-lucide="${escapeHtml(s.icon || 'file-spreadsheet')}"></i>
              </div>
              <div>
                <h3>${escapeHtml(s.title)}</h3>
                <span class="badge ${badgeClass}">${escapeHtml(s.category)}</span>
              </div>
            </div>
            <div class="catalog-actions">
              <button class="icon-action-btn edit-btn" onclick="openEditServiceModal('${s.id}')" title="Editar datos o precio">
                <i data-lucide="edit-3"></i>
              </button>
              <button class="icon-action-btn delete-btn" onclick="deleteService('${s.id}')" title="Eliminar servicio">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </div>

          <div class="catalog-price-box ${s.theme || 'emerald'}">
            <span class="catalog-price-label">Precio Referencial</span>
            <span class="catalog-price-value">${escapeHtml(s.price)}</span>
          </div>

          <div class="catalog-body">
            <div class="catalog-field">
              <label>Qué incluye:</label>
              <p>${escapeHtml(s.includes)}</p>
            </div>
            <div class="catalog-specs-row">
              <div><strong>Durabilidad:</strong> ${escapeHtml(s.durability || 'A convenir')}</div>
              <div><strong>Materiales:</strong> ${escapeHtml(s.materials || 'Insumos certificados')}</div>
              <div><strong>Personal:</strong> ${escapeHtml(s.staff || 'Técnicos certificados')}</div>
              <div><strong>Horario:</strong> ${escapeHtml(s.schedule || 'A convenir')}</div>
            </div>
          </div>
        </div>

        <div class="catalog-card-footer">
          <button class="btn btn-outline btn-sm w-full" onclick="openEditServiceModal('${s.id}')">
            <i data-lucide="edit-3"></i> Editar Servicio y Precio
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

window.openNewServiceModal = function() {
  const modal = document.getElementById('serviceModal');
  if (!modal) return;

  document.getElementById('serviceEditId').value = '';
  document.getElementById('serviceForm').reset();
  document.getElementById('serviceModalTitle').textContent = 'Agregar Servicio / Cotización';
  document.getElementById('serviceModalSubtitle').textContent = 'Configura el nombre, detalles técnicos y precio del nuevo servicio.';
  document.getElementById('submitServiceText').textContent = 'Guardar Servicio';

  modal.classList.add('show');
  setTimeout(() => {
    document.getElementById('serviceName')?.focus();
  }, 50);
};

window.openEditServiceModal = function(serviceId) {
  const service = servicesCatalog.find(s => s.id === serviceId);
  if (!service) return;

  const modal = document.getElementById('serviceModal');
  if (!modal) return;

  document.getElementById('serviceEditId').value = service.id;
  document.getElementById('serviceName').value = service.title;
  document.getElementById('servicePrice').value = service.price;
  document.getElementById('serviceCategory').value = service.category;
  document.getElementById('serviceTheme').value = service.theme || 'emerald';
  document.getElementById('serviceIcon').value = service.icon || 'file-spreadsheet';
  document.getElementById('serviceIncludes').value = service.includes || '';
  document.getElementById('serviceDurability').value = service.durability || '';
  document.getElementById('serviceMaterials').value = service.materials || '';
  document.getElementById('serviceStaff').value = service.staff || '';
  document.getElementById('serviceSchedule').value = service.schedule || '';

  document.getElementById('serviceModalTitle').textContent = 'Editar Servicio / Cotización';
  document.getElementById('serviceModalSubtitle').textContent = `Modificando los datos y precio de "${service.title}"`;
  document.getElementById('submitServiceText').textContent = 'Guardar Cambios';

  modal.classList.add('show');
  setTimeout(() => {
    document.getElementById('servicePrice')?.focus();
  }, 50);
};

window.closeServiceModal = function() {
  const modal = document.getElementById('serviceModal');
  if (modal) {
    modal.classList.remove('show');
    document.getElementById('serviceForm')?.reset();
    document.getElementById('serviceEditId').value = '';
  }
};

window.handleSaveService = function(e) {
  e.preventDefault();

  const editId = document.getElementById('serviceEditId').value;
  const name = document.getElementById('serviceName').value.trim();
  const price = document.getElementById('servicePrice').value.trim();
  const category = document.getElementById('serviceCategory').value.trim();
  const theme = document.getElementById('serviceTheme').value;
  const icon = document.getElementById('serviceIcon').value;
  const includes = document.getElementById('serviceIncludes').value.trim();
  const durability = document.getElementById('serviceDurability').value.trim();
  const materials = document.getElementById('serviceMaterials').value.trim();
  const staff = document.getElementById('serviceStaff').value.trim();
  const schedule = document.getElementById('serviceSchedule').value.trim();

  if (editId) {
    // Editar servicio existente
    const service = servicesCatalog.find(s => s.id === editId);
    if (service) {
      service.title = name;
      service.price = price;
      service.category = category;
      service.theme = theme;
      service.icon = icon;
      service.includes = includes;
      service.durability = durability;
      service.materials = materials;
      service.staff = staff;
      service.schedule = schedule;
      if (window.firebaseSync) {
        window.firebaseSync.saveDoc('services_catalog', service.id, service);
      }
      showToast(`Servicio "${name}" actualizado correctamente.`);
    }
  } else {
    // Agregar nuevo servicio
    const newService = {
      id: `S-${Date.now()}`,
      title: name,
      price: price,
      category: category,
      theme: theme,
      icon: icon,
      includes: includes,
      durability: durability,
      materials: materials,
      staff: staff,
      schedule: schedule
    };
    servicesCatalog.push(newService);
    if (window.firebaseSync) {
      window.firebaseSync.saveDoc('services_catalog', newService.id, newService);
    }
    showToast(`Nuevo servicio "${name}" registrado con éxito.`);
  }

  saveServicesToStorage();
  renderCatalogServices();
  closeServiceModal();
};

window.deleteService = function(serviceId) {
  const service = servicesCatalog.find(s => s.id === serviceId);
  if (!service) return;

  if (confirm(`¿Estás seguro de que deseas eliminar el servicio "${service.title}" del catálogo?`)) {
    servicesCatalog = servicesCatalog.filter(s => s.id !== serviceId);
    saveServicesToStorage();
    if (window.firebaseSync) {
      window.firebaseSync.deleteDoc('services_catalog', serviceId);
    }
    renderCatalogServices();
    showToast(`Servicio "${service.title}" eliminado del catálogo.`);
  }
};

// ===================================================================
// GESTIÓN DINÁMICA DE ESTADOS COMERCIALES (AGREGAR / QUITAR)
// ===================================================================

window.openManageStatusesModal = function() {
  const modal = document.getElementById('manageStatusesModal');
  if (!modal) return;
  renderProspectStatusesManageList();
  modal.classList.add('show');
  setTimeout(() => {
    document.getElementById('newStatusName')?.focus();
  }, 50);
  if (window.lucide) window.lucide.createIcons();
};

window.closeManageStatusesModal = function() {
  const modal = document.getElementById('manageStatusesModal');
  if (modal) {
    modal.classList.remove('show');
    document.getElementById('addStatusForm')?.reset();
  }
};

function renderProspectStatusesManageList() {
  const list = document.getElementById('statusesManageList');
  if (!list) return;

  if (prospectStatuses.length === 0) {
    list.innerHTML = `<div style="text-align:center; padding:15px; color:#64748B; font-size:0.85rem;">No hay estados configurados. Crea uno a continuación.</div>`;
    return;
  }

  list.innerHTML = prospectStatuses.map(st => {
    const cfg = getStatusConfig(st.id);
    const count = prospects.filter(p => p.status === st.id).length;
    return `
      <div class="status-manage-item">
        <div class="status-manage-info">
          <span class="status-indicator-dot ${cfg.dotClass}"></span>
          <span class="status-manage-name">${cfg.emoji} ${escapeHtml(st.name)}</span>
          <span class="badge ${cfg.badgeClass}" style="font-size:0.7rem; padding:1px 6px;">${count} prospecto${count === 1 ? '' : 's'}</span>
        </div>
        <button type="button" class="status-delete-btn" onclick="deleteStatus('${st.id}')" title="Eliminar este estado">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

window.handleAddNewStatus = function(e) {
  e.preventDefault();
  const nameInput = document.getElementById('newStatusName');
  const colorInput = document.getElementById('newStatusColor');
  const name = nameInput.value.trim();
  const color = colorInput.value;

  if (!name) return;

  // Generar ID seguro
  let baseId = name.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 20);
  
  if (!baseId || baseId === '_') baseId = `estado_${Date.now().toString().slice(-4)}`;

  let statusId = baseId;
  let counter = 1;
  while (prospectStatuses.some(s => s.id === statusId)) {
    statusId = `${baseId}_${counter++}`;
  }

  const newSt = {
    id: statusId,
    name: name,
    color: color
  };
  prospectStatuses.push(newSt);

  saveProspectStatuses();
  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('prospect_statuses', statusId, newSt);
  }
  nameInput.value = '';
  renderProspectStatusesManageList();
  renderProspectFilterTabs();
  populateProspectStatusDropdowns();
  showToast(`Estado "${name}" agregado exitosamente.`);
};

window.deleteStatus = function(statusId) {
  const statusObj = prospectStatuses.find(s => s.id === statusId);
  if (!statusObj) return;

  if (prospectStatuses.length <= 1) {
    alert('Debes conservar al menos un estado en tu embudo comercial.');
    return;
  }

  const assignedProspects = prospects.filter(p => p.status === statusId);
  const confirmMsg = assignedProspects.length > 0
    ? `Hay ${assignedProspects.length} prospecto(s) con el estado "${statusObj.name}". Si lo eliminas, pasarán al primer estado disponible. ¿Deseas continuar?`
    : `¿Deseas eliminar el estado "${statusObj.name}"?`;

  if (!confirm(confirmMsg)) return;

  prospectStatuses = prospectStatuses.filter(s => s.id !== statusId);

  // Reasignar prospectos que tenían este estado al primer estado
  const fallbackStatus = prospectStatuses[0].id;
  assignedProspects.forEach(p => {
    p.status = fallbackStatus;
  });

  saveProspectStatuses();
  saveProspectsToStorage();
  if (window.firebaseSync) {
    window.firebaseSync.deleteDoc('prospect_statuses', statusId);
    assignedProspects.forEach(p => {
      window.firebaseSync.saveDoc('prospects', p.id, p);
    });
  }
  if (activeProspectFilter === statusId) {
    activeProspectFilter = 'all';
  }

  renderProspectStatusesManageList();
  renderProspectFilterTabs();
  populateProspectStatusDropdowns();
  renderProspects();
  updateCounters();

  showToast(`Estado "${statusObj.name}" eliminado.`);
};

function populateProspectStatusDropdowns() {
  const select = document.getElementById('prospectStatus');
  if (!select) return;

  select.innerHTML = prospectStatuses.map(st => {
    const cfg = getStatusConfig(st.id);
    return `<option value="${st.id}">${cfg.emoji} ${escapeHtml(st.name)}</option>`;
  }).join('');
}

// ===================================================================
// HELPERS DE CALENDARIO / AGENDAMIENTO DE VISITAS
// ===================================================================

window.handleNewProspectDateChange = function() {
  const dateInput = document.getElementById('prospectActionDate');
  const actionInput = document.getElementById('prospectNextAction');
  const statusSelect = document.getElementById('prospectStatus');

  if (dateInput && dateInput.value) {
    const [year, month, day] = dateInput.value.split('-');
    const dateObj = new Date(year, month - 1, day);
    const options = { weekday: 'long', day: 'numeric', month: 'long' };
    const dateFormatted = dateObj.toLocaleDateString('es-CO', options);
    
    if (actionInput) {
      actionInput.value = `Visita técnica agendada para el ${dateFormatted}`;
    }

    if (statusSelect && prospectStatuses.some(s => s.id === 'reunion')) {
      statusSelect.value = 'reunion';
    }
  }
};

window.handleDrawerScheduleDateChange = function() {
  const dateInput = document.getElementById('drawerActionDate');
  const timeInput = document.getElementById('drawerActionTime');
  const typeSelect = document.getElementById('drawerMeetingType');
  const nextActionInput = document.getElementById('drawerNextAction');

  if (!dateInput || !dateInput.value) return;

  const [year, month, day] = dateInput.value.split('-');
  const dateObj = new Date(year, month - 1, day);
  const options = { weekday: 'long', day: 'numeric', month: 'long' };
  const dateFormatted = dateObj.toLocaleDateString('es-CO', options);

  const timeVal = timeInput ? timeInput.value : '';
  let timeStr = '';
  if (timeVal) {
    const [h, m] = timeVal.split(':');
    const hourNum = parseInt(h, 10);
    const ampm = hourNum >= 12 ? 'PM' : 'AM';
    const hour12 = hourNum % 12 || 12;
    timeStr = ` a las ${hour12}:${m} ${ampm}`;
  }

  const typeName = typeSelect ? typeSelect.value : 'Visita técnica';
  if (nextActionInput) {
    nextActionInput.value = `${typeName} agendada para el ${dateFormatted}${timeStr}`;
  }

  // Si existe el estado 'reunion', seleccionarlo automáticamente
  const reunionStatus = prospectStatuses.find(s => s.id === 'reunion');
  if (reunionStatus) {
    setProspectStatusInDrawer('reunion');
  }
};

window.setQuickDrawerDate = function(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');

  const dateInput = document.getElementById('drawerActionDate');
  if (dateInput) {
    dateInput.value = `${yyyy}-${mm}-${dd}`;
    handleDrawerScheduleDateChange();
  }
};

window.handleClientScheduleDateChange = function() {
  const dateInput = document.getElementById('drawerClientScheduleDate');
  const timeInput = document.getElementById('drawerClientScheduleTime');
  const typeSelect = document.getElementById('drawerClientMeetingType');
  const lastServiceInput = document.getElementById('drawerClientLastService');

  if (!dateInput || !dateInput.value) return;

  const [year, month, day] = dateInput.value.split('-');
  const dateObj = new Date(year, month - 1, day);
  const options = { weekday: 'long', day: 'numeric', month: 'long' };
  const dateFormatted = dateObj.toLocaleDateString('es-CO', options);

  const timeVal = timeInput ? timeInput.value : '';
  let timeStr = '';
  if (timeVal) {
    const [h, m] = timeVal.split(':');
    const hourNum = parseInt(h, 10);
    const ampm = hourNum >= 12 ? 'PM' : 'AM';
    const hour12 = hourNum % 12 || 12;
    timeStr = ` a las ${hour12}:${m} ${ampm}`;
  }

  const typeName = typeSelect ? typeSelect.value : 'Visita técnica de ejecución';
  if (lastServiceInput) {
    lastServiceInput.value = `${typeName} agendada para el ${dateFormatted}${timeStr}`;
  }
};

window.setQuickClientDate = function(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');

  const dateInput = document.getElementById('drawerClientScheduleDate');
  if (dateInput) {
    dateInput.value = `${yyyy}-${mm}-${dd}`;
    handleClientScheduleDateChange();
  }
};

// ===================================================================
// MÓDULO: AGENDA DE CITAS & CONTROL DE SEGUIMIENTO
// ===================================================================

function formatAppointmentDate(dateStr) {
  if (!dateStr) return { dayLabel: 'Fecha por confirmar', dateBadgeText: 'PENDIENTE', isToday: false };

  const todayStr = getTodayDateString(0);
  const tomorrowStr = getTodayDateString(1);

  if (dateStr === todayStr) {
    return { dayLabel: 'HOY (Prioridad Alta)', dateBadgeText: 'HOY', isToday: true };
  }
  if (dateStr === tomorrowStr) {
    return { dayLabel: 'MAÑANA', dateBadgeText: 'MAÑANA', isToday: false };
  }

  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const dayOfWeek = dayNames[d.getDay()] || '';
    const monthName = monthNames[d.getMonth()] || '';
    const dayNum = d.getDate();
    return {
      dayLabel: `${dayOfWeek.toUpperCase()}, ${dayNum} DE ${monthName.toUpperCase()}`,
      dateBadgeText: `${dayNum} ${monthName.slice(0, 3)}`,
      isToday: false
    };
  }

  return { dayLabel: dateStr, dateBadgeText: dateStr, isToday: false };
}

let activeCalendarFilter = 'all';

window.filterCalendar = function(filterType, ev) {
  activeCalendarFilter = filterType;
  const tabs = document.querySelectorAll('#calendarFilterTabs .filter-tab');
  tabs.forEach(t => t.classList.remove('active'));
  if (ev && ev.currentTarget) {
    ev.currentTarget.classList.add('active');
  } else {
    const target = document.querySelector(`#calendarFilterTabs [data-cal-filter="${filterType}"]`);
    if (target) target.classList.add('active');
  }
  renderCalendar();
};

window.renderCalendar = function() {
  const container = document.getElementById('agendaEventsContainer');
  if (!container) return;

  const searchQuery = (document.getElementById('searchCalendarInput')?.value || '').toLowerCase().trim();

  const filtered = appointments.filter(apt => {
    const matchesFilter = (activeCalendarFilter === 'all') || 
      (activeCalendarFilter === 'prospects' && apt.entityType === 'prospect') ||
      (activeCalendarFilter === 'clients' && apt.entityType === 'client');

    const matchesSearch = !searchQuery ||
      (apt.company && apt.company.toLowerCase().includes(searchQuery)) ||
      (apt.contactPerson && apt.contactPerson.toLowerCase().includes(searchQuery)) ||
      (apt.meetingType && apt.meetingType.toLowerCase().includes(searchQuery)) ||
      (apt.service && apt.service.toLowerCase().includes(searchQuery)) ||
      (apt.objective && apt.objective.toLowerCase().includes(searchQuery));

    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-list-state" style="padding: 48px 20px; text-align: center; background: #FFFFFF; border-radius: 12px; border: 1px dashed #CBD5E1;">
        <i data-lucide="calendar-check-2" style="width: 44px; height: 44px; color: #10B981; margin: 0 auto 12px auto; display: block;"></i>
        <h3 style="font-size: 1.05rem; font-weight: 700; color: #0F172A; margin-bottom: 6px;">¡Estás al día con tus citas!</h3>
        <p style="font-size: 0.85rem; color: #64748B; max-width: 420px; margin: 0 auto 16px auto;">
          ${searchQuery ? 'No se encontraron citas que coincidan con la búsqueda.' : 'No tienes citas ni visitas pendientes por atender en este filtro. Agenda una nueva cita o marca visitas desde prospectos y clientes.'}
        </p>
        <button class="btn btn-primary btn-sm" onclick="openNewAppointmentModal()">
          <i data-lucide="plus"></i> <span>+ Agendar Nueva Cita</span>
        </button>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  // Sort by date ascending (chronological)
  const sorted = [...filtered].sort((a, b) => {
    if ((a.date || '') < (b.date || '')) return -1;
    if ((a.date || '') > (b.date || '')) return 1;
    return (a.time || '').localeCompare(b.time || '');
  });

  // Group by date
  const groups = {};
  sorted.forEach(apt => {
    const dateKey = apt.date || 'sin_fecha';
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(apt);
  });

  let html = '';
  Object.keys(groups).forEach(dateKey => {
    const groupApts = groups[dateKey];
    const dateMeta = formatAppointmentDate(dateKey);

    html += `
      <div class="agenda-day-card">
        <div class="day-title-bar">
          <span class="day-label">
            <i data-lucide="calendar" style="width:14px; height:14px; display:inline; vertical-align:middle; margin-right:4px; color:#059669;"></i>
            ${escapeHtml(dateMeta.dayLabel)}
          </span>
          <span class="badge ${dateMeta.isToday ? 'badge-amber' : 'badge-primary'}">
            ${groupApts.length} ${groupApts.length === 1 ? 'Cita' : 'Citas'}
          </span>
        </div>
        <div class="agenda-events-list">
          ${groupApts.map(apt => {
            const cleanPhone = apt.phone ? apt.phone.replace(/\\s+/g, '') : '';
            return `
              <div class="agenda-event-item ${apt.entityType === 'prospect' ? 'urgent-border' : ''}" id="apt-card-${apt.id}">
                <div class="event-time-badge" style="${apt.entityType === 'client' ? 'background:#E0F2FE; color:#0369A1;' : 'background:#FEF3C7; color:#92400E;'}">
                  <strong>${escapeHtml(apt.time || '09:00 AM')}</strong>
                  <small>${escapeHtml(dateMeta.dateBadgeText)}</small>
                </div>
                <div class="event-details">
                  <div class="event-type-row">
                    <span class="badge ${apt.entityType === 'client' ? 'badge-emerald' : 'badge-amber'}">
                      ${apt.entityType === 'client' ? '🟢 CLIENTE OFICIAL' : '🟡 PROSPECTO'}
                    </span>
                    <span class="event-client-name">${escapeHtml(apt.company)}</span>
                    <span style="font-size:0.75rem; color:#64748B;">• ${escapeHtml(apt.meetingType)}</span>
                  </div>
                  <div class="event-objective">
                    <strong>Objetivo:</strong> ${escapeHtml(apt.objective || 'Reunión comercial o inspección')}
                  </div>
                  <div class="event-meta">
                    <span><i data-lucide="user"></i> ${escapeHtml(apt.contactPerson)}</span>
                    <span>
                      <i data-lucide="phone"></i> ${escapeHtml(apt.phone)}
                      ${cleanPhone ? `
                        <a href="https://wa.me/57${cleanPhone}" target="_blank" onclick="event.stopPropagation()" style="color:#10B981; margin-left:3px; display:inline-flex;" title="Abrir WhatsApp">
                          <i data-lucide="message-circle" style="width:12px; height:12px;"></i>
                        </a>
                      ` : ''}
                    </span>
                    ${apt.service ? `<span><i data-lucide="tag"></i> ${escapeHtml(apt.service)}</span>` : ''}
                    ${apt.address ? `<span><i data-lucide="map-pin"></i> ${escapeHtml(apt.address)}</span>` : ''}
                  </div>
                </div>
                <div class="event-actions">
                  <button class="btn-attended" onclick="markAppointmentAttended('${apt.id}', event)" title="Marcar cita como atendida y retirarla del módulo">
                    <i data-lucide="check"></i>
                    <span>Atendido</span>
                  </button>
                  <button class="btn btn-sm btn-outline" onclick="openEntityDrawerFromAppointment('${apt.entityType}', '${apt.entityId}')" title="Abrir ficha completa">
                    <i data-lucide="external-link"></i>
                    <span>Ver Ficha</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
  if (window.lucide) window.lucide.createIcons();
};

window.markAppointmentAttended = function(aptId, ev) {
  if (ev) {
    ev.stopPropagation();
    ev.preventDefault();
  }

  const idx = appointments.findIndex(a => a.id === aptId);
  if (idx === -1) return;

  const apt = appointments[idx];
  const cardEl = document.getElementById(`apt-card-${aptId}`);
  if (cardEl) {
    cardEl.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    cardEl.style.opacity = '0';
    cardEl.style.transform = 'scale(0.95) translateY(-8px)';
  }

  setTimeout(() => {
    // Sincronizar asistencia en el histórico de citas del prospecto o cliente
    syncAttendedStatusToEntityHistory(apt);

    appointments.splice(idx, 1);
    saveAppointments();
    if (window.firebaseSync) {
      window.firebaseSync.deleteDoc('appointments', aptId);
    }
    renderCalendar();
    updateCounters();
    showToast(`✓ Cita con "${apt.company}" atendida con éxito. Registrada en su histórico.`);
  }, 220);
};

// ===================================================================
// HISTÓRICO DE CITAS MÚLTIPLES Y ACORDEÓN EN DRAWERS (PROSPECTOS / CLIENTES)
// ===================================================================

window.toggleDrawerScheduleForm = function(entityType) {
  const headerId = entityType === 'client' ? 'clientScheduleHeader' : 'prospectScheduleHeader';
  const bodyId = entityType === 'client' ? 'clientScheduleBody' : 'prospectScheduleBody';
  const header = document.getElementById(headerId);
  const body = document.getElementById(bodyId);
  if (!header || !body) return;

  const isOpen = body.classList.toggle('open');
  header.classList.toggle('open', isOpen);
};

function formatTime12h(timeStr) {
  if (!timeStr) return '09:00 AM';
  if (timeStr.includes('AM') || timeStr.includes('PM')) return timeStr;
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const h = parseInt(parts[0], 10);
  const m = parts[1];
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${m} ${ampm}`;
}

function formatReadableAppointmentDate(dateStr) {
  if (!dateStr) return 'Fecha por confirmar';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  const opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
  const txt = d.toLocaleDateString('es-CO', opts);
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

function getEntityAppointmentsHistory(entityType, entity) {
  const history = Array.isArray(entity.appointmentsHistory) ? [...entity.appointmentsHistory] : [];
  const seenIds = new Set(history.map(a => a.id));

  // Incluir citas heredadas del módulo Agenda si aún no están en el histórico
  if (typeof appointments !== 'undefined') {
    appointments
      .filter(a => a.entityType === entityType && a.entityId === entity.id)
      .forEach(a => {
        if (!seenIds.has(a.id)) {
          history.push({
            id: a.id,
            date: a.date,
            time: a.time,
            meetingType: a.meetingType,
            objective: a.objective || '',
            attended: false,
            createdAt: a.createdAt || a.date || ''
          });
          seenIds.add(a.id);
        }
      });
  }

  // Pendientes primero, luego por fecha más reciente
  history.sort((a, b) => {
    if (Boolean(a.attended) !== Boolean(b.attended)) {
      return a.attended ? 1 : -1;
    }
    return (b.date || '').localeCompare(a.date || '');
  });

  return history;
}

window.renderDrawerAppointmentsHistoryHtml = function(entityType, entity) {
  if (!entity) return '';
  const history = getEntityAppointmentsHistory(entityType, entity);

  if (history.length === 0) {
    return '';
  }

  const pendingCount = history.filter(h => !h.attended).length;
  const attendedCount = history.filter(h => h.attended).length;

  return `
    <div class="appointments-history-label">
      <span>📋 Histórico de citas (${history.length})</span>
      <span style="font-weight:600; color:#64748B;">${pendingCount} pendiente(s) • ${attendedCount} asistida(s)</span>
    </div>
    ${history.map(apt => `
      <div class="apt-history-card ${apt.attended ? 'attended' : ''}">
        <div class="apt-history-info">
          <div class="apt-history-date">
            <i data-lucide="${apt.attended ? 'check-circle-2' : 'calendar'}"></i>
            <span>${escapeHtml(formatReadableAppointmentDate(apt.date))} • ${escapeHtml(formatTime12h(apt.time))}</span>
          </div>
          <div class="apt-history-type">${escapeHtml(apt.meetingType || 'Cita programada')}</div>
          ${apt.objective ? `<div class="apt-history-note">${escapeHtml(apt.objective)}</div>` : ''}
          ${apt.attended && apt.attendedDateFormatted ? `<div class="apt-history-note" style="color:#15803D; font-weight:600; margin-top:2px;">Asistida el ${escapeHtml(apt.attendedDateFormatted)}</div>` : ''}
        </div>
        <div class="apt-history-actions">
          ${apt.attended
            ? `<span class="apt-attended-badge"><i data-lucide="check" style="width:12px; height:12px;"></i> Asistida</span>`
            : `<button type="button" class="btn-mark-attended-sm" onclick="markDrawerAppointmentAttended('${entityType}', '${entity.id}', '${apt.id}')" title="Marcar esta cita como asistida">
                 <i data-lucide="check"></i> <span>Ya asistí</span>
               </button>`
          }
          <button type="button" class="apt-delete-btn" onclick="deleteDrawerAppointment('${entityType}', '${entity.id}', '${apt.id}')" title="Eliminar del histórico">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `).join('')}
  `;
};

window.addEntityAppointmentFromDrawer = function(entityType, entityId, silent = false) {
  const isClient = (entityType === 'client');
  const entity = isClient
    ? clients.find(c => c.id === entityId)
    : prospects.find(p => p.id === entityId);
  if (!entity) return;

  const dateInput = document.getElementById(isClient ? 'drawerClientScheduleDate' : 'drawerActionDate');
  const timeInput = document.getElementById(isClient ? 'drawerClientScheduleTime' : 'drawerActionTime');
  const typeSelect = document.getElementById(isClient ? 'drawerClientMeetingType' : 'drawerMeetingType');
  const noteInput = document.getElementById(isClient ? 'drawerClientAppointmentNote' : 'drawerAppointmentNote');

  const dateVal = dateInput ? dateInput.value : '';
  if (!dateVal) {
    if (!silent) {
      showToast('Por favor selecciona una fecha en el calendario para agendar la cita.');
      dateInput?.focus();
    }
    return;
  }

  const timeVal = formatTime12h(timeInput ? timeInput.value : (isClient ? '08:00' : '09:00'));
  const meetingType = typeSelect ? typeSelect.value : (isClient ? 'Visita de Ejecución Técnica (Cuadrilla)' : 'Visita técnica de inspección');
  const objective = noteInput ? noteInput.value.trim() : '';

  const aptId = `APT-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`;
  const newHistoryEntry = {
    id: aptId,
    date: dateVal,
    time: timeVal,
    meetingType: meetingType,
    objective: objective,
    attended: false,
    createdAt: new Date().toISOString()
  };

  if (!Array.isArray(entity.appointmentsHistory)) {
    entity.appointmentsHistory = [];
  }
  entity.appointmentsHistory.unshift(newHistoryEntry);

  const summaryText = `${meetingType} el ${formatReadableAppointmentDate(dateVal)} a las ${timeVal}`;
  if (isClient) {
    entity.lastServiceDate = summaryText;
    const lastSvcEl = document.getElementById('drawerClientLastService');
    if (lastSvcEl) lastSvcEl.value = summaryText;
    saveClientsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('clients', entity.id, entity);
    renderClients();
  } else {
    entity.nextAction = summaryText;
    const nextActEl = document.getElementById('drawerNextAction');
    if (nextActEl) nextActEl.value = summaryText;
    saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('prospects', entity.id, entity);
    renderProspects();
  }

  // Agregar también a la lista global de Agenda (permite múltiples citas por entidad)
  const newGlobalApt = {
    id: aptId,
    entityType: entityType,
    entityId: entity.id,
    company: entity.company,
    contactPerson: entity.contactPerson || '',
    phone: entity.phone || '',
    date: dateVal,
    time: timeVal,
    meetingType: meetingType,
    objective: objective || `${meetingType} - ${entity.company}`,
    service: entity.service || '',
    address: entity.address || ''
  };
  appointments.unshift(newGlobalApt);
  saveAppointments();
  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('appointments', newGlobalApt.id, newGlobalApt);
  }

  // Limpiar campos y plegar el formulario
  if (dateInput) dateInput.value = '';
  if (noteInput) noteInput.value = '';
  const bodyEl = document.getElementById(isClient ? 'clientScheduleBody' : 'prospectScheduleBody');
  const headerEl = document.getElementById(isClient ? 'clientScheduleHeader' : 'prospectScheduleHeader');
  if (bodyEl) bodyEl.classList.remove('open');
  if (headerEl) headerEl.classList.remove('open');

  // Re-renderizar cuadritos del histórico en el drawer
  const listContainer = document.getElementById(isClient ? 'drawerClientAppointmentsList' : 'drawerProspectAppointmentsList');
  if (listContainer) {
    listContainer.innerHTML = renderDrawerAppointmentsHistoryHtml(entityType, entity);
    if (window.lucide) window.lucide.createIcons();
  }

  renderCalendar();
  updateCounters();
  if (!silent) {
    showToast(`✓ Cita agendada para "${entity.company}" el ${formatReadableAppointmentDate(dateVal)}.`);
  }
};

window.markDrawerAppointmentAttended = function(entityType, entityId, aptId) {
  const isClient = (entityType === 'client');
  const entity = isClient
    ? clients.find(c => c.id === entityId)
    : prospects.find(p => p.id === entityId);
  if (!entity) return;

  if (!Array.isArray(entity.appointmentsHistory)) {
    entity.appointmentsHistory = [];
  }

  let entry = entity.appointmentsHistory.find(a => a.id === aptId);
  if (!entry) {
    const legacy = appointments.find(a => a.id === aptId);
    if (legacy) {
      entry = {
        id: legacy.id,
        date: legacy.date,
        time: legacy.time,
        meetingType: legacy.meetingType,
        objective: legacy.objective || '',
        attended: false,
        createdAt: new Date().toISOString()
      };
      entity.appointmentsHistory.unshift(entry);
    }
  }

  if (entry) {
    entry.attended = true;
    entry.attendedAt = new Date().toISOString();
    entry.attendedDateFormatted = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // Retirar de la agenda activa (pendientes)
  const gIdx = appointments.findIndex(a => a.id === aptId);
  if (gIdx !== -1) {
    appointments.splice(gIdx, 1);
    saveAppointments();
    if (window.firebaseSync) window.firebaseSync.deleteDoc('appointments', aptId);
  }

  if (isClient) {
    saveClientsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('clients', entity.id, entity);
  } else {
    saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('prospects', entity.id, entity);
  }

  const listContainer = document.getElementById(isClient ? 'drawerClientAppointmentsList' : 'drawerProspectAppointmentsList');
  if (listContainer) {
    listContainer.innerHTML = renderDrawerAppointmentsHistoryHtml(entityType, entity);
    if (window.lucide) window.lucide.createIcons();
  }

  renderCalendar();
  updateCounters();
  showToast('✓ Cita marcada como asistida y guardada en el histórico.');
};

window.deleteDrawerAppointment = function(entityType, entityId, aptId) {
  const isClient = (entityType === 'client');
  const entity = isClient
    ? clients.find(c => c.id === entityId)
    : prospects.find(p => p.id === entityId);
  if (!entity) return;

  if (Array.isArray(entity.appointmentsHistory)) {
    entity.appointmentsHistory = entity.appointmentsHistory.filter(a => a.id !== aptId);
  }

  const gIdx = appointments.findIndex(a => a.id === aptId);
  if (gIdx !== -1) {
    appointments.splice(gIdx, 1);
    saveAppointments();
    if (window.firebaseSync) window.firebaseSync.deleteDoc('appointments', aptId);
  }

  if (isClient) {
    saveClientsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('clients', entity.id, entity);
  } else {
    saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('prospects', entity.id, entity);
  }

  const listContainer = document.getElementById(isClient ? 'drawerClientAppointmentsList' : 'drawerProspectAppointmentsList');
  if (listContainer) {
    listContainer.innerHTML = renderDrawerAppointmentsHistoryHtml(entityType, entity);
    if (window.lucide) window.lucide.createIcons();
  }

  renderCalendar();
  updateCounters();
  showToast('Cita eliminada del histórico.');
};

function syncAttendedStatusToEntityHistory(apt) {
  if (!apt || !apt.entityId) return;
  const isClient = (apt.entityType === 'client');
  const entity = isClient
    ? clients.find(c => c.id === apt.entityId)
    : prospects.find(p => p.id === apt.entityId);
  if (!entity) return;

  if (!Array.isArray(entity.appointmentsHistory)) {
    entity.appointmentsHistory = [];
  }

  let entry = entity.appointmentsHistory.find(a => a.id === apt.id);
  if (!entry) {
    entry = {
      id: apt.id,
      date: apt.date,
      time: apt.time,
      meetingType: apt.meetingType,
      objective: apt.objective || '',
      attended: true,
      attendedAt: new Date().toISOString(),
      attendedDateFormatted: new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
    };
    entity.appointmentsHistory.unshift(entry);
  } else {
    entry.attended = true;
    entry.attendedAt = new Date().toISOString();
    entry.attendedDateFormatted = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  if (isClient) {
    saveClientsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('clients', entity.id, entity);
  } else {
    saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('prospects', entity.id, entity);
  }
}

window.openEntityDrawerFromAppointment = function(entityType, entityId) {
  if (entityType === 'prospect') {
    openProspectDrawer(entityId);
  } else if (entityType === 'client') {
    openClientDrawer(entityId);
  }
};

window.openNewAppointmentModal = function() {
  const modal = document.getElementById('newAppointmentModal');
  if (!modal) return;

  const aptDateInput = document.getElementById('aptDate');
  if (aptDateInput) {
    aptDateInput.value = getTodayDateString(0);
  }

  updateAppointmentEntitiesDropdown();
  modal.classList.add('show');
  if (window.lucide) window.lucide.createIcons();
};

window.closeNewAppointmentModal = function() {
  const modal = document.getElementById('newAppointmentModal');
  if (modal) {
    modal.classList.remove('show');
    document.getElementById('newAppointmentForm')?.reset();
  }
};

window.updateAppointmentEntitiesDropdown = function() {
  const typeSelect = document.getElementById('aptEntityType');
  const entitySelect = document.getElementById('aptEntitySelect');
  if (!typeSelect || !entitySelect) return;

  const type = typeSelect.value;
  if (type === 'prospect') {
    entitySelect.innerHTML = prospects.map(p => `
      <option value="${p.id}">${escapeHtml(p.company)} — ${escapeHtml(p.contactPerson)} (${escapeHtml(p.phone)})</option>
    `).join('');
  } else {
    entitySelect.innerHTML = clients.map(c => `
      <option value="${c.id}">${escapeHtml(c.company)} — NIT: ${escapeHtml(c.nit)} (${escapeHtml(c.contactPerson)})</option>
    `).join('');
  }
};

window.setModalQuickDate = function(daysOffset) {
  const input = document.getElementById('aptDate');
  if (input) {
    input.value = getTodayDateString(daysOffset);
  }
};

window.handleSaveNewAppointment = function(e) {
  e.preventDefault();

  const entityType = document.getElementById('aptEntityType').value;
  const entityId = document.getElementById('aptEntitySelect').value;
  const date = document.getElementById('aptDate').value;
  const time = document.getElementById('aptTime').value;
  const meetingType = document.getElementById('aptMeetingType').value;
  const objective = document.getElementById('aptObjective').value.trim();

  let entity = null;
  if (entityType === 'prospect') {
    entity = prospects.find(p => p.id === entityId);
  } else {
    entity = clients.find(c => c.id === entityId);
  }

  if (!entity) {
    alert('No se pudo encontrar la empresa seleccionada.');
    return;
  }

  upsertAppointment({
    entityType: entityType,
    entityId: entityId,
    company: entity.company,
    contactPerson: entity.contactPerson,
    phone: entity.phone,
    date: date,
    time: time,
    meetingType: meetingType,
    objective: objective || `Cita agendada: ${meetingType}`,
    service: entity.service || (Array.isArray(entity.services) ? entity.services.join(' • ') : ''),
    address: entity.address || ''
  });

  const dateFmt = formatAppointmentDate(date);
  if (entityType === 'prospect') {
    entity.nextAction = `${meetingType} (${dateFmt.dateBadgeText} a las ${time})`;
    renderProspects();
  } else {
    entity.lastServiceDate = `Visita programada: ${dateFmt.dateBadgeText} a las ${time}`;
    renderClients();
  }

  renderCalendar();
  updateCounters();
  closeNewAppointmentModal();
  showToast(`Cita agendada con "${entity.company}" para el ${date} a las ${time}.`);
};

// ===================================================================
// GESTIÓN DE CLIENTES FINALIZADOS (FINALIZAR Y REACTIVAR)
// ===================================================================

window.finishClient = function(clientId) {
  const index = clients.findIndex(c => c.id === clientId);
  if (index === -1) return;

  const client = clients[index];
  if (!confirm(`¿Confirmas que el servicio de "${client.company}" ha finalizado y deseas trasladarlo a Clientes Finalizados?`)) {
    return;
  }

  const cServices = (Array.isArray(client.services) && client.services.length > 0)
    ? client.services
    : (client.service ? [client.service] : []);

  const finishedItem = {
    ...client,
    completionDate: `Finalizado el ${new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    notes: client.notes || 'Servicio ejecutado y finalizado a conformidad.'
  };

  clients.splice(index, 1);
  finishedClients.unshift(finishedItem);

  saveClientsToStorage();
  saveFinishedClients();

  if (window.firebaseSync) {
    window.firebaseSync.deleteDoc('clients', clientId);
    window.firebaseSync.saveDoc('finished_clients', finishedItem.id, finishedItem);
  }

  renderClients();
  renderFinishedClients();
  updateCounters();

  showToast(`Cliente "${client.company}" finalizado y trasladado a "Clientes Finalizados".`);
};

window.finishClientFromDrawer = function(clientId) {
  closeDrawer();
  finishClient(clientId);
};

window.reactivateAsProspect = function(finishedClientId) {
  const index = finishedClients.findIndex(fc => fc.id === finishedClientId);
  if (index === -1) return;

  const fc = finishedClients[index];

  if (!confirm(`¿El cliente "${fc.company}" volvió a contactar y deseas enviarlo a Prospectos para iniciar un nuevo proceso?`)) {
    return;
  }

  const initialStatus = (prospectStatuses && prospectStatuses.length > 0) ? prospectStatuses[0].id : 'sin_contacto';
  const fcServices = (Array.isArray(fc.services) && fc.services.length > 0)
    ? fc.services
    : (fc.service ? fc.service.split('•').map(s => s.trim()) : []);

  const newProspect = {
    id: `P-${Date.now().toString().slice(-4)}`,
    company: fc.company,
    contactPerson: fc.contactPerson,
    phone: fc.phone,
    service: fc.service,
    services: fcServices,
    status: initialStatus,
    nextAction: 'Cliente recurrente - Contactó nuevamente. Cuadrar nueva propuesta.',
    estimatedValue: fc.contractedValue || 'Por definir',
    notes: `Cliente recurrente (${fc.completionDate || 'Servicio anterior'}). Notas previas: ${fc.notes || 'Ninguna'}`
  };

  finishedClients.splice(index, 1);
  prospects.unshift(newProspect);

  saveFinishedClients();
  saveProspectsToStorage();

  if (window.firebaseSync) {
    window.firebaseSync.deleteDoc('finished_clients', finishedClientId);
    window.firebaseSync.saveDoc('prospects', newProspect.id, newProspect);
  }

  renderProspects();
  renderFinishedClients();
  updateCounters();

  switchTab('prospects');
  showToast(`"${fc.company}" enviado a Prospectos. ¡Nuevo ciclo comercial iniciado!`);
};

function renderFinishedClients() {
  const container = document.getElementById('finishedClientsListContainer');
  if (!container) return;

  const searchQuery = (document.getElementById('searchFinishedClientInput')?.value || '').toLowerCase().trim();

  const filtered = finishedClients.filter(fc => {
    const servicesText = (Array.isArray(fc.services) ? fc.services.join(' ') : (fc.service || '')).toLowerCase();
    const matchesSearch = !searchQuery || 
      fc.company.toLowerCase().includes(searchQuery) ||
      (fc.nit && fc.nit.toLowerCase().includes(searchQuery)) ||
      fc.contactPerson.toLowerCase().includes(searchQuery) ||
      servicesText.includes(searchQuery);

    return matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-list-state">
        <i data-lucide="archive"></i>
        <h3>No hay clientes finalizados en este momento</h3>
        <p>Cuando pulses el botón <strong>"Finalizar"</strong> en el módulo Clientes, se trasladarán aquí automáticamente.</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = filtered.map(fc => {
    const cleanPhone = fc.phone ? fc.phone.replace(/\s+/g, '') : '';
    const fcServices = (Array.isArray(fc.services) && fc.services.length > 0)
      ? fc.services
      : (fc.service ? fc.service.split('•').map(s => s.trim()) : []);

    let servicesMarkup = '';
    if (fcServices.length <= 1) {
      const sTitle = fcServices[0] || fc.service || 'Servicio culminado';
      servicesMarkup = `
        <span class="service-title" title="${escapeHtml(sTitle)}">
          <i data-lucide="award" style="width:14px; height:14px; color: #7C3AED; flex-shrink:0;"></i>
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(sTitle)}</span>
        </span>
      `;
    } else {
      servicesMarkup = `
        <div class="services-chips-container">
          <div class="services-summary-row">
            <span class="badge badge-purple" style="font-size:0.68rem; padding:2px 7px;">
              <i data-lucide="layers" style="width:11px; height:11px;"></i> ${fcServices.length} Servicios Ejecutados
            </span>
          </div>
          <div class="services-pills-list">
            ${fcServices.map(s => `<span class="service-pill" title="${escapeHtml(s)}">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div class="list-item-card" onclick="openFinishedClientDrawer('${fc.id}')" title="Clic para ver detalles de la ficha histórica de ${fc.company}">
        <!-- Col 1: Datos de la Empresa -->
        <div class="item-main-info">
          <div class="item-avatar finished-avatar">${fc.company.substring(0, 2).toUpperCase()}</div>
          <div class="item-titles">
            <h3 class="item-name" title="${fc.company}">
              ${fc.company}
              <i data-lucide="file-check-2" style="width:13px; height:13px; color:#A855F7;"></i>
            </h3>
            <div class="item-contact">
              <strong>NIT:</strong> ${fc.nit || 'Sin NIT'}
            </div>
            <div class="item-contact">
              <i data-lucide="user"></i>
              <span>${fc.contactPerson}</span>
              ${cleanPhone ? `
                <a href="https://wa.me/57${cleanPhone}" target="_blank" onclick="event.stopPropagation()" title="Escribir al WhatsApp" style="color: #10B981; margin-left: 4px; display:inline-flex;">
                  <i data-lucide="message-circle" style="width:14px; height:14px;"></i>
                </a>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- Col 2: Servicios Ejecutados & Valor -->
        <div class="item-service-col">
          ${servicesMarkup}
          <span class="service-value" style="color: #7E22CE; font-size: 0.82rem;">${fc.contractedValue || '$ 0 COP'}</span>
        </div>

        <!-- Col 3: Estado & Fecha de Finalización -->
        <div class="item-status-col">
          <div class="status-row">
            <span class="badge badge-purple"><i data-lucide="check-check"></i> Servicio Finalizado</span>
          </div>
          <div class="next-action-text" title="${fc.completionDate || 'Servicio Culminado'}">
            <i data-lucide="calendar-check" style="color:#9333EA;"></i>
            <span>${fc.completionDate || 'Completado con éxito'}</span>
          </div>
          <small style="color: #64748B; font-size: 0.72rem;"><i data-lucide="map-pin" style="width:12px; height:12px; display:inline;"></i> ${fc.address || 'Instalaciones del cliente'}</small>
        </div>

        <!-- Col 4: Acciones -->
        <div class="item-actions-col">
          <button class="btn btn-sm btn-reactivate" onclick="event.stopPropagation(); reactivateAsProspect('${fc.id}')" title="El cliente volvió a contactar. Mover a prospectos para iniciar nuevo ciclo de atención.">
            <i data-lucide="rotate-ccw"></i>
            <span>Mover a Prospecto</span>
          </button>
          <button class="icon-action-btn delete-btn" onclick="event.stopPropagation(); deleteFinishedClient('${fc.id}')" title="Eliminar cliente finalizado">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

window.filterFinishedClients = function() {
  renderFinishedClients();
};

window.openFinishedClientDrawer = function(finishedClientId) {
  const fc = finishedClients.find(item => item.id === finishedClientId);
  if (!fc) return;

  currentDrawerEntity = { type: 'finished-client', id: finishedClientId };

  const drawerContent = document.getElementById('drawerContent');
  if (!drawerContent) return;

  const cleanPhone = fc.phone ? fc.phone.replace(/\s+/g, '') : '';

  drawerContent.innerHTML = `
    <!-- HEADER DEL DRAWER -->
    <div class="drawer-header">
      <div class="drawer-header-left">
        <span class="badge badge-purple"><i data-lucide="check-check"></i> CLIENTE FINALIZADO (HISTÓRICO)</span>
        <span style="font-size:0.78rem; color:#64748B;">ID: ${fc.id}</span>
      </div>
      <button class="drawer-close-btn" onclick="closeDrawer()" title="Cerrar panel"><i data-lucide="x"></i></button>
    </div>

    <!-- CUERPO DEL DRAWER -->
    <div class="drawer-body">
      <div class="drawer-title-section">
        <h2 class="drawer-company-title">${fc.company}</h2>
        <div class="drawer-company-subtitle">
          <i data-lucide="user"></i> <span>${fc.contactPerson}</span> • 
          <i data-lucide="phone"></i> <span>${fc.phone}</span>
          ${cleanPhone ? `
            <a href="https://wa.me/57${cleanPhone}" target="_blank" style="color:#10B981; display:inline-flex; align-items:center;" title="Abrir WhatsApp">
              <i data-lucide="message-circle" style="width:14px; height:14px;"></i>
            </a>
          ` : ''}
        </div>
      </div>

      <!-- SECCIÓN RESUMEN DE FINALIZACIÓN -->
      <div class="drawer-section-card" style="background:#FAF5FF; border-color:#E9D5FF;">
        <div class="drawer-section-title" style="color:#7E22CE;">
          <i data-lucide="award"></i> ESTADO DEL SERVICIO:
        </div>
        <p style="font-size:0.85rem; color:#6B21A8; margin:0 0 8px 0; font-weight:600;">
          ${fc.completionDate || 'Servicio culminado y certificado.'}
        </p>
        <div style="font-size:0.8rem; color:#581C87;">
          <strong>Valor total contratado:</strong> ${fc.contractedValue}
        </div>
      </div>

      <!-- SECCIÓN NOTAS TÉCNICAS HISTÓRICAS -->
      <div class="drawer-section-card">
        <div class="drawer-section-title">
          <i data-lucide="file-text"></i> NOTAS TÉCNICAS Y ANTECEDENTES:
        </div>
        <div class="notes-container">
          <p style="font-size:0.85rem; color:#334155; margin:0; line-height:1.5;">${fc.notes || 'Sin notas registradas.'}</p>
        </div>
      </div>

      <!-- SECCIÓN DATOS FISCALES -->
      <div class="drawer-section-card">
        <div class="drawer-section-title">
          <i data-lucide="building"></i> DATOS DE CONTACTO Y FACTURACIÓN:
        </div>
        <div class="drawer-fields-grid">
          <div class="drawer-input-group">
            <label>NIT / Documento</label>
            <input type="text" value="${fc.nit || ''}" readonly style="background:#F8FAFC;">
          </div>
          <div class="drawer-input-group">
            <label>Dirección</label>
            <input type="text" value="${fc.address || ''}" readonly style="background:#F8FAFC;">
          </div>
          <div class="drawer-input-group" style="grid-column: span 2;">
            <label>Servicio(s) Realizado(s)</label>
            <input type="text" value="${fc.service || ''}" readonly style="background:#F8FAFC;">
          </div>
        </div>
      </div>
    </div>

    <!-- FOOTER DEL DRAWER -->
    <div class="drawer-footer">
      <button class="btn btn-danger-outline" onclick="deleteFinishedClient('${fc.id}')" title="Eliminar cliente finalizado">
        <i data-lucide="trash-2"></i>
        <span>Eliminar Histórico</span>
      </button>

      <div style="display:flex; align-items:center; gap:8px;">
        <button class="btn btn-reactivate" onclick="closeDrawer(); reactivateAsProspect('${fc.id}')" title="Mover a prospecto para nuevo proceso">
          <i data-lucide="rotate-ccw"></i>
          <span>Mover a Prospecto (Reiniciar Proceso)</span>
        </button>

        <button class="btn btn-outline" onclick="openInvoiceForClient('${fc.company}', '${fc.nit}', '${fc.address}')">
          <i data-lucide="receipt"></i>
          <span>Ver en Factura</span>
        </button>
      </div>
    </div>
  `;

  openDrawer();
  if (window.lucide) window.lucide.createIcons();
};

// ===================================================================
// DESCARGA DE TRABAJO COTIZADO EN PDF (PLANTILLA OFICIAL SIN PRECIOS)
// ===================================================================

let currentQuotedClient = null;

function getServiceTechnicalDetails(serviceTitle) {
  const cleanTitle = (serviceTitle || '').toLowerCase().trim();

  // Buscar coincidencia en el catálogo dinámico
  const found = servicesCatalog.find(s => {
    const sTitle = s.title.toLowerCase();
    return sTitle.includes(cleanTitle) || cleanTitle.includes(sTitle) ||
           (cleanTitle.includes('plaga') && sTitle.includes('plaga')) ||
           (cleanTitle.includes('fumiga') && sTitle.includes('plaga')) ||
           (cleanTitle.includes('residuo') && sTitle.includes('residuo')) ||
           (cleanTitle.includes('ambiental') && sTitle.includes('ambiental')) ||
           (cleanTitle.includes('agua') && sTitle.includes('agua'));
  });

  if (found) {
    return {
      title: found.title,
      category: found.category || 'Servicio Ambiental Certificado',
      includes: found.includes || 'Procedimiento técnico ejecutado bajo normativa ambiental vigente y protocolos de bioseguridad.',
      durability: found.durability || '3 meses de garantía oficial',
      materials: found.materials || 'Piretroides ecológicos y geles sin olor con registro sanitario Invima/ICA',
      staff: found.staff || 'Cuadrilla de 2 Técnicos certificados con ARL vigente',
      schedule: found.schedule || 'A convenir con la empresa (Jornada diurna o nocturna)'
    };
  }

  // Valores predeterminados en caso de servicio personalizado
  if (cleanTitle.includes('plaga') || cleanTitle.includes('fumiga')) {
    return {
      title: 'Manejo y Control Integral de Plagas',
      category: 'Desinfección & Fumigación',
      includes: 'Inspección perimetral, aspersión focalizada con motomochila, termonebulización en cielo raso y ductos, cebado de estaciones de control y expedición de certificado oficial de salubridad.',
      durability: '3 meses de garantía técnica oficial',
      materials: 'Piretroides ecológicos biodegradables y geles sin olor de banda toxicológica segura',
      staff: '2 Técnicos certificados en bioseguridad y control de vectores',
      schedule: 'Nocturno o fines de semana (4 horas aproximadamente)'
    };
  } else if (cleanTitle.includes('residuo')) {
    return {
      title: 'Gestión y Manejo Integral de Residuos',
      category: 'Recolección & Disposición',
      includes: 'Recolección especializada de residuos ordinarios y peligrosos (RESPEL), pesaje en sitio con báscula calibrada, transporte con manifiesto de carga y entrega de certificado en celda de seguridad autorizada.',
      durability: 'Certificado de disposición final emitido por manifiesto',
      materials: 'Contenedores rotulados, bolsas de alta densidad y precintos de seguridad',
      staff: 'Conductor capacitado + 2 Operarios de cargue con dotación EPP completa',
      schedule: 'Rutas programadas de 6:00 AM a 2:00 PM según itinerario acordado'
    };
  } else if (cleanTitle.includes('ambiental')) {
    return {
      title: 'Asesorías y Consultorías Ambientales',
      category: 'Auditorías & Permisos',
      includes: 'Diagnóstico de cumplimiento normativo ambiental, asesoría técnica en manejo de vertimientos, revisión de registros documentales y radicación de plan de manejo ante la autoridad ambiental.',
      durability: 'Concepto técnico con vigencia y soporte anual',
      materials: 'Modelación técnica ambiental y formatos normativos homologados',
      staff: '1 Ingeniero Ambiental Senior especialista',
      schedule: 'Lunes a Viernes jornada diurna coordinada con planta'
    };
  }

  return {
    title: serviceTitle,
    category: 'Servicio Especializado de Saneamiento',
    includes: 'Inspección técnica preliminar, ejecución de actividades especializadas según protocolo corporativo y radicación de informe técnico final de ejecución.',
    durability: 'Garantía técnica de conformidad',
    materials: 'Insumos homologados y certificados con ficha técnica oficial (FDS/MSDS)',
    staff: 'Personal técnico calificado con certificación en bioseguridad',
    schedule: 'A convenir según disponibilidad de planta'
  };
}

window.downloadQuotedWork = function(clientId) {
  const c = clients.find(item => item.id === clientId) || finishedClients.find(item => item.id === clientId);
  if (!c) return;

  currentQuotedClient = c;

  const container = document.getElementById('quotedWorkPdfContainer');
  const modal = document.getElementById('quotedWorkModal');
  const modalTitle = document.getElementById('quotedWorkModalTitle');

  if (modalTitle) {
    modalTitle.textContent = `Trabajo Cotizado: ${c.company}`;
  }

  // Extraer la lista de servicios seleccionados
  let serviceList = [];
  if (Array.isArray(c.services) && c.services.length > 0) {
    serviceList = c.services;
  } else if (c.service) {
    serviceList = c.service.split(/[•&,]/).map(s => s.trim()).filter(Boolean);
  } else {
    serviceList = ['Manejo y Control Integral de Plagas'];
  }

  const servicesDetails = serviceList.map(name => getServiceTechnicalDetails(name));

  const headerSrc = window.AMBI_HEADER_BASE64 || 'img/membrete-header.png';
  const footerSrc = window.AMBI_FOOTER_BASE64 || 'img/membrete-footer.png';
  const emissionDate = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  const docCode = `OTC-AMB-${(c.id || '').replace(/[^0-9]/g, '') || '2026-08'}`;

  container.innerHTML = `
    <div style="min-height:1020px; display:flex; flex-direction:column; justify-content:space-between; background:#FFFFFF; font-family: Arial, Helvetica, sans-serif;">
      <div>
        <!-- ENCABEZADO MEMBRETADO OFICIAL (CONTROL DE PLAGAS.DOCX) -->
        <div style="width:100%; padding-top:10px;">
          <img src="${headerSrc}" alt="Ambi Soluciones S.A.S." style="width:100%; height:auto; display:block;">
        </div>

        <div style="padding: 12px 48px 16px 48px;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid #059669; padding-bottom: 10px; margin-bottom: 14px;">
            <div>
              <div style="font-size: 14px; font-weight: 800; color: #064E3B;">ESPECIFICACIÓN DE TRABAJO COTIZADO</div>
              <div style="font-size: 9.5px; color: #059669; font-weight: 700; text-transform: uppercase;">Alcance Operativo & Ficha Técnica Oficial</div>
            </div>
            <div style="text-align:right; font-size: 10px; color: #475569; font-weight: 700;">
              CÓDIGO: ${docCode}
            </div>
          </div>

    <!-- TARJETA DE DATOS DEL CLIENTE (TODA LA INFORMACIÓN COMPLETA) -->
    <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; margin-bottom: 18px;">
      <div style="font-size: 10.5px; font-weight: 800; color: #0F172A; text-transform: uppercase; margin-bottom: 10px; display:flex; align-items:center; gap:6px; letter-spacing: 0.4px;">
        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#059669;"></span>
        INFORMACIÓN DEL CLIENTE Y LUGAR DE PRESTACIÓN
      </div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 7px 16px; font-size: 10.5px; color: #334155;">
        <div><strong style="color:#64748B; font-size:9.5px; display:block;">EMPRESA / RAZÓN SOCIAL:</strong> <span style="color:#0F172A; font-weight:700; font-size:11px;">${escapeHtml(c.company)}</span></div>
        <div><strong style="color:#64748B; font-size:9.5px; display:block;">NIT / DOCUMENTO:</strong> <span style="color:#0F172A; font-weight:600;">${escapeHtml(c.nit || 'Pendiente por registrar')}</span></div>
        <div><strong style="color:#64748B; font-size:9.5px; display:block;">PERSONA DE CONTACTO:</strong> <span style="color:#0F172A; font-weight:600;">${escapeHtml(c.contactPerson)}</span></div>
        <div><strong style="color:#64748B; font-size:9.5px; display:block;">TELÉFONO / CELULAR:</strong> <span style="color:#0F172A; font-weight:600;">${escapeHtml(c.phone)}</span></div>
        <div style="grid-column: span 2;"><strong style="color:#64748B; font-size:9.5px; display:block;">DIRECCIÓN DE EJECUCIÓN DEL SERVICIO:</strong> <span style="color:#0F172A; font-weight:600;">${escapeHtml(c.address || 'Instalaciones principales del cliente')}</span></div>
        <div><strong style="color:#64748B; font-size:9.5px; display:block;">FECHA DE EMISIÓN:</strong> <span style="color:#0F172A; font-weight:600;">${emissionDate}</span></div>
        <div><strong style="color:#64748B; font-size:9.5px; display:block;">ESTADO:</strong> <span style="color:#059669; font-weight:800;">✓ SERVICIOS COTIZADOS Y CONFIRMADOS</span></div>
      </div>
    </div>

    <!-- ESPECIFICACIÓN TÉCNICA DE LOS TRABAJOS (SIN PRECIOS) -->
    <div style="margin-bottom: 18px;">
      <div style="font-size: 11.5px; font-weight: 800; color: #064E3B; margin-bottom: 12px; text-transform: uppercase; border-left: 4px solid #059669; padding-left: 8px; letter-spacing: 0.3px;">
        DETALLE Y ALCANCE DE LOS TRABAJOS SELECCIONADOS (${servicesDetails.length} ${servicesDetails.length === 1 ? 'Servicio' : 'Servicios'})
      </div>

      ${servicesDetails.map((s, idx) => `
        <div style="background: #FFFFFF; border: 1.5px solid #CBD5E1; border-radius: 8px; padding: 14px 16px; margin-bottom: 14px; page-break-inside: avoid;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 10px; border-bottom: 1px dashed #E2E8F0; padding-bottom: 8px;">
            <div style="font-size: 12px; font-weight: 800; color: #0F172A;">
              ${idx + 1}. ${escapeHtml(s.title)}
            </div>
            <span style="background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; font-size: 9.5px; font-weight: 700; padding: 2px 9px; border-radius: 12px;">
              ${escapeHtml(s.category)}
            </span>
          </div>

          <div style="font-size: 10.5px; color: #334155; line-height: 1.5; margin-bottom: 12px;">
            <strong style="color: #065F46; font-size: 10px;">¿QUÉ INCLUYE EL PROCEDIMIENTO?:</strong>
            <p style="margin: 4px 0 0 0; color: #1E293B;">${escapeHtml(s.includes)}</p>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 8px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 9px 12px; font-size: 9.5px;">
            <div>
              <strong style="color: #475569;">Garantía / Durabilidad:</strong>
              <div style="color: #0F172A; font-weight: 600; margin-top: 1px;">${escapeHtml(s.durability)}</div>
            </div>
            <div>
              <strong style="color: #475569;">Materiales e Insumos:</strong>
              <div style="color: #0F172A; font-weight: 600; margin-top: 1px;">${escapeHtml(s.materials)}</div>
            </div>
            <div>
              <strong style="color: #475569;">Personal Asignado:</strong>
              <div style="color: #0F172A; font-weight: 600; margin-top: 1px;">${escapeHtml(s.staff)}</div>
            </div>
            <div>
              <strong style="color: #475569;">Horario / Duración:</strong>
              <div style="color: #0F172A; font-weight: 600; margin-top: 1px;">${escapeHtml(s.schedule)}</div>
            </div>
          </div>
        </div>
      `).join('')}
    </div>

    ${c.notes ? `
      <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-size: 10px; color: #92400E; page-break-inside: avoid;">
        <strong style="display:block; margin-bottom:2px;">CONDICIONES OPERATIVAS Y REQUERIMIENTOS ESPECIALES DE PLANTA:</strong>
        <span style="color:#78350F; line-height:1.4;">${escapeHtml(c.notes)}</span>
      </div>
    ` : ''}

    <!-- COMPROMISOS Y POLÍTICA DE BIOSEGURIDAD -->
    <div style="background: #F1F5F9; border-radius: 6px; padding: 9px 12px; margin-bottom: 26px; font-size: 8.8px; color: #475569; line-height: 1.45; page-break-inside: avoid;">
      <strong style="color: #1E293B; display:block; margin-bottom: 3px;">NORMATIVA Y CUMPLIMIENTO AMBIENTAL:</strong>
      • Protocolos estandarizados conforme al Decreto 1076 de 2015, Resolución 2184 de 2019 y lineamientos de salud pública.<br>
      • Productos con registro sanitario oficial vigente (Invima/ICA), formulados para bajo impacto ambiental y alta efectividad técnica.<br>
      • Al término de cada labor se expide Certificado Oficial de Ejecución Técnica y entrega de fichas técnicas para archivo de auditoría.
    </div>

    <!-- FIRMAS DE CONFORMIDAD -->
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 24px; padding-top: 10px; page-break-inside: avoid;">
      <div style="text-align: center; border-top: 1.5px solid #94A3B8; padding-top: 8px;">
        <div style="font-size: 11px; font-weight: 800; color: #0F172A;">DIRECTOR TÉCNICO & OPERATIVO</div>
        <div style="font-size: 9.5px; color: #059669; font-weight: 700;">AMBI SOLUCIONES S.A.S.</div>
        <div style="font-size: 8.5px; color: #64748B;">Saneamiento Ambiental Certificado</div>
      </div>
      <div style="text-align: center; border-top: 1.5px solid #94A3B8; padding-top: 8px;">
        <div style="font-size: 11px; font-weight: 800; color: #0F172A;">${escapeHtml(c.contactPerson).toUpperCase()}</div>
        <div style="font-size: 9.5px; color: #475569; font-weight: 700;">${escapeHtml(c.company)}</div>
        <div style="font-size: 8.5px; color: #64748B;">Aceptación de Alcance Técnico de Trabajo</div>
      </div>
    </div>
        </div>
      </div>

      <!-- PIE DE PÁGINA MEMBRETADO OFICIAL (MEMBRETE.DOCX) -->
      ${buildOfficialLetterheadFooterHtml()}
    </div>
  `;

  if (modal) {
    modal.classList.add('show');
    if (window.lucide) window.lucide.createIcons();
  }

  showToast(`Ficha de Trabajo Cotizado para "${c.company}" generada. Listo para descargar o imprimir.`);
};

window.closeQuotedWorkModal = function() {
  const modal = document.getElementById('quotedWorkModal');
  if (modal) {
    modal.classList.remove('show');
  }
};

window.generateAndSavePdf = function() {
  const container = document.getElementById('quotedWorkPdfContainer');
  if (!container || !currentQuotedClient) return;

  const btn = document.getElementById('btnDownloadQuotedPdf');
  const originalText = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i data-lucide="loader"></i> Generando PDF...';
    if (window.lucide) window.lucide.createIcons();
  }

  const cleanName = currentQuotedClient.company.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `Trabajo_Cotizado_${cleanName}_AmbiSoluciones.pdf`;

  if (window.html2pdf) {
    const opt = {
      margin: [0, 0, 0, 0],
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    window.html2pdf().set(opt).from(container).save().then(() => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalText;
        if (window.lucide) window.lucide.createIcons();
      }
      showToast(`PDF "${filename}" descargado con éxito.`);
    }).catch(err => {
      console.error('Error al generar PDF con html2pdf:', err);
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalText;
        if (window.lucide) window.lucide.createIcons();
      }
      window.print();
    });
  } else {
    window.print();
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  }
};

window.printQuotedWork = function() {
  window.print();
};

// ===================================================================
// COTIZADOR DINÁMICO & GENERADOR DE PDF PARA PROSPECTOS
// ===================================================================

let currentQuoteProspectId = null;

function parseCurrencyNumber(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : Math.round(val);
  if (!val) return 0;
  const clean = String(val).replace(/[^0-9]/g, '');
  return clean ? parseInt(clean, 10) : 0;
}

function formatCurrencyCOP(num) {
  const n = parseCurrencyNumber(num);
  return '$ ' + n.toLocaleString('es-CO');
}

window.handleQuotePriceInput = function(input) {
  const val = parseCurrencyNumber(input.value);
  input.value = val > 0 ? ('$ ' + val.toLocaleString('es-CO')) : '';
  calculateQuoteTotals();
};

window.openProspectQuoteModal = function(prospectId) {
  const p = prospects.find(item => item.id === prospectId);
  if (!p) return;

  currentQuoteProspectId = prospectId;

  const modal = document.getElementById('prospectQuoteModal');
  if (!modal) return;

  const titleEl = document.getElementById('prospectQuoteModalTitle');
  const subtitleEl = document.getElementById('prospectQuoteModalSubtitle');
  if (titleEl) titleEl.textContent = `Cotización para ${p.company}`;
  if (subtitleEl) subtitleEl.textContent = `Configura los servicios, valores unitarios y cronograma de actividades para ${p.contactPerson}.`;

  const itemsTbody = document.getElementById('quoteItemsTableBody');
  const schedTbody = document.getElementById('quoteScheduleTableBody');
  const scopeTextarea = document.getElementById('quoteScopeNotes');
  const schedTitleInput = document.getElementById('quoteScheduleTitle');
  const ivaCheckbox = document.getElementById('quoteIncludeIva');
  const cityInput = document.getElementById('quoteCity');
  const subjectInput = document.getElementById('quoteSubject');

  if (itemsTbody) itemsTbody.innerHTML = '';
  if (schedTbody) schedTbody.innerHTML = '';

  if (p.quoteData && Array.isArray(p.quoteData.items) && p.quoteData.items.length > 0) {
    // Cargar cotización previamente guardada
    p.quoteData.items.forEach(item => addQuoteItemRow(item));

    if (cityInput) {
      cityInput.value = p.quoteData.city || 'Barranquilla';
    }
    if (subjectInput) {
      subjectInput.value = p.quoteData.subject || 'Propuesta Comercial de Servicio integral de aseo';
    }
    if (scopeTextarea) {
      scopeTextarea.value = p.quoteData.scopeNotes || '';
    }
    if (schedTitleInput) {
      schedTitleInput.value = p.quoteData.scheduleTitle || '1. PLAN Y ALCANCE DEL SERVICIO (Visita Quincenal de Control)';
    }
    if (Array.isArray(p.quoteData.schedule) && p.quoteData.schedule.length > 0) {
      p.quoteData.schedule.forEach(phase => addQuoteScheduleRow(phase));
    } else {
      populateDefaultScheduleRows();
    }
    if (ivaCheckbox) {
      ivaCheckbox.checked = p.quoteData.totals ? (p.quoteData.totals.includeIva !== false) : true;
    }
  } else {
    if (cityInput) {
      cityInput.value = 'Barranquilla';
    }
    if (subjectInput) {
      subjectInput.value = 'Propuesta Comercial de Servicio integral de aseo';
    }
    // Generar datos iniciales basados en la empresa y los servicios seleccionados
    const serviceNames = (Array.isArray(p.services) && p.services.length > 0)
      ? p.services
      : (p.service && p.service !== 'Por definir' ? p.service.split(/[•&,]/).map(s => s.trim()).filter(Boolean) : []);

    if (serviceNames.length > 0) {
      serviceNames.forEach(sName => {
        addQuoteItemRow({
          desc: `SERVICIO ${sName.toUpperCase()} - ${p.company.toUpperCase()}`,
          qty: 1,
          unit: 'Und',
          unitPrice: 250000
        });
      });
    } else {
      addQuoteItemRow({
        desc: `SERVICIO CONTROL DE PLAGAS ${p.company.toUpperCase()}`,
        qty: 1,
        unit: 'Und',
        unitPrice: 250000
      });
    }

    if (scopeTextarea) {
      scopeTextarea.value = 'El presente valor corresponde al (1) servicio de Control de plagas de las oficinas por método de Aspersión, Nebulización si se requiere con insecticidas de alta residualidad que permitan el control y Control de roedores que de acuerdo a cada característica de las oficinas se hará la aplicación se harán las recomendaciones pertinentes de frecuencia.';
    }

    if (schedTitleInput) {
      schedTitleInput.value = '1. PLAN Y ALCANCE DEL SERVICIO (Visita Quincenal de Control)';
    }

    populateDefaultScheduleRows();

    if (ivaCheckbox) {
      ivaCheckbox.checked = true;
    }
  }

  calculateQuoteTotals();
  modal.classList.add('show');
  if (window.lucide) window.lucide.createIcons();
};

function populateDefaultScheduleRows() {
  addQuoteScheduleRow({
    period: 'Semana 1',
    phase: 'Instalación y Saturación',
    actions: 'Control de plagas general, enfocado a insectos rastreros y voladores (cucarachas, hormigas, moscas, mosquitos) además del Control de roedores',
    goal: 'Controlar cucarachas en lokers, zonas de alimentación y sala de ventas y oficinas. Aplicación de cebos para roedores y mantener niveles poblacionales.'
  });

  addQuoteScheduleRow({
    period: 'Semana 3',
    phase: 'Refuerzo y Relevo',
    actions: 'Revisión de consumos, reposición de cebos y rotación de ingrediente activo (evita recelo al cebo). Retiro de especímenes.',
    goal: 'Eliminar a los individuos dominantes de la colonia.'
  });
}

window.closeProspectQuoteModal = function() {
  const modal = document.getElementById('prospectQuoteModal');
  if (modal) modal.classList.remove('show');
};

window.addQuoteItemRow = function(item = {}) {
  const tbody = document.getElementById('quoteItemsTableBody');
  if (!tbody) return;

  const tr = document.createElement('tr');
  const unitPriceVal = item.unitPrice ? parseCurrencyNumber(item.unitPrice) : 0;
  const unitPriceStr = unitPriceVal > 0 ? ('$ ' + unitPriceVal.toLocaleString('es-CO')) : '';

  tr.innerHTML = `
    <td>
      <input type="text" class="quote-table-input quote-item-desc" value="${escapeHtml(item.desc || '')}" placeholder="Ej: SERVICIO CONTROL DE PLAGAS SEDE..." style="font-weight:600;">
    </td>
    <td style="text-align:center;">
      <input type="number" min="1" step="1" class="quote-table-input quote-item-qty" value="${item.qty || 1}" oninput="calculateQuoteTotals()" style="text-align:center; font-weight:700;">
    </td>
    <td style="text-align:center;">
      <input type="text" class="quote-table-input quote-item-unit" value="${escapeHtml(item.unit || 'Und')}" style="text-align:center;">
    </td>
    <td style="text-align:right;">
      <input type="text" class="quote-table-input quote-item-price" value="${unitPriceStr}" oninput="handleQuotePriceInput(this)" placeholder="$ 0" style="text-align:right; font-weight:700;">
    </td>
    <td style="text-align:right;">
      <span class="quote-item-subtotal" style="font-weight:800; color:#0F172A; font-size:0.85rem; display:block;">$ 0</span>
    </td>
    <td style="text-align:center;">
      <button type="button" class="btn-remove-row" onclick="removeQuoteItemRow(this)" title="Quitar este servicio">
        <i data-lucide="trash-2"></i>
      </button>
    </td>
  `;

  tbody.appendChild(tr);
  if (window.lucide) window.lucide.createIcons();
  calculateQuoteTotals();
};

window.removeQuoteItemRow = function(btn) {
  const tbody = document.getElementById('quoteItemsTableBody');
  if (!tbody) return;

  const rows = tbody.querySelectorAll('tr');
  if (rows.length > 1) {
    btn.closest('tr').remove();
  } else {
    const row = rows[0];
    row.querySelector('.quote-item-desc').value = '';
    row.querySelector('.quote-item-qty').value = '1';
    row.querySelector('.quote-item-unit').value = 'Und';
    row.querySelector('.quote-item-price').value = '';
    row.querySelector('.quote-item-subtotal').textContent = '$ 0';
  }
  calculateQuoteTotals();
};

window.calculateQuoteTotals = function() {
  const tbody = document.getElementById('quoteItemsTableBody');
  if (!tbody) return { subtotal: 0, iva: 0, total: 0, includeIva: true };

  let subtotal = 0;
  const rows = tbody.querySelectorAll('tr');

  rows.forEach(row => {
    const qtyInput = row.querySelector('.quote-item-qty');
    const priceInput = row.querySelector('.quote-item-price');
    const subtotalSpan = row.querySelector('.quote-item-subtotal');

    const qty = parseInt(qtyInput ? qtyInput.value : 1, 10) || 0;
    const price = parseCurrencyNumber(priceInput ? priceInput.value : 0);
    const rowSubtotal = qty * price;

    if (subtotalSpan) {
      subtotalSpan.textContent = formatCurrencyCOP(rowSubtotal);
    }
    subtotal += rowSubtotal;
  });

  const includeIva = document.getElementById('quoteIncludeIva')?.checked ?? true;
  const iva = includeIva ? Math.round(subtotal * 0.19) : 0;
  const total = subtotal + iva;

  const dispSubtotal = document.getElementById('quoteDisplaySubtotal');
  const dispIva = document.getElementById('quoteDisplayIva');
  const dispTotal = document.getElementById('quoteDisplayTotal');

  if (dispSubtotal) dispSubtotal.textContent = formatCurrencyCOP(subtotal);
  if (dispIva) dispIva.textContent = formatCurrencyCOP(iva);
  if (dispTotal) dispTotal.textContent = formatCurrencyCOP(total);

  return { subtotal, iva, total, includeIva };
};

window.addQuoteScheduleRow = function(phase = {}) {
  const tbody = document.getElementById('quoteScheduleTableBody');
  if (!tbody) return;

  const count = tbody.querySelectorAll('tr').length + 1;
  const defaultPeriod = `Semana ${(count * 2) - 1}`;
  const tr = document.createElement('tr');

  tr.innerHTML = `
    <td>
      <input type="text" class="quote-table-input quote-sched-period" value="${escapeHtml(phase.period || defaultPeriod)}" placeholder="Ej: Semana 1" style="font-weight:700; text-align:center;">
    </td>
    <td>
      <input type="text" class="quote-table-input quote-sched-phase" value="${escapeHtml(phase.phase || '')}" placeholder="Ej: Instalación y Saturación" style="font-weight:600;">
    </td>
    <td>
      <textarea rows="2" class="quote-table-input quote-sched-actions" placeholder="Acciones técnicas a realizar...">${escapeHtml(phase.actions || '')}</textarea>
    </td>
    <td>
      <textarea rows="2" class="quote-table-input quote-sched-goal" placeholder="Meta de control...">${escapeHtml(phase.goal || '')}</textarea>
    </td>
    <td style="text-align:center;">
      <button type="button" class="btn-remove-row" onclick="removeQuoteScheduleRow(this)" title="Quitar fase">
        <i data-lucide="trash-2"></i>
      </button>
    </td>
  `;

  tbody.appendChild(tr);
  if (window.lucide) window.lucide.createIcons();
};

window.removeQuoteScheduleRow = function(btn) {
  const tbody = document.getElementById('quoteScheduleTableBody');
  if (!tbody) return;

  const rows = tbody.querySelectorAll('tr');
  if (rows.length > 1) {
    btn.closest('tr').remove();
  } else {
    const row = rows[0];
    row.querySelector('.quote-sched-period').value = '';
    row.querySelector('.quote-sched-phase').value = '';
    row.querySelector('.quote-sched-actions').value = '';
    row.querySelector('.quote-sched-goal').value = '';
  }
};

window.handleFinishProspectQuote = function() {
  if (!currentQuoteProspectId) return;

  const p = prospects.find(item => item.id === currentQuoteProspectId);
  if (!p) return;

  const itemRows = document.querySelectorAll('#quoteItemsTableBody tr');
  const items = [];

  itemRows.forEach(row => {
    const desc = row.querySelector('.quote-item-desc')?.value.trim() || '';
    const qty = parseInt(row.querySelector('.quote-item-qty')?.value, 10) || 1;
    const unit = row.querySelector('.quote-item-unit')?.value.trim() || 'Und';
    const unitPrice = parseCurrencyNumber(row.querySelector('.quote-item-price')?.value);
    const subtotal = qty * unitPrice;

    if (desc || unitPrice > 0) {
      items.push({ desc, qty, unit, unitPrice, subtotal });
    }
  });

  if (items.length === 0) {
    alert('Por favor agrega al menos una descripción de servicio y su valor unitario para finalizar la cotización.');
    return;
  }

  const schedRows = document.querySelectorAll('#quoteScheduleTableBody tr');
  const schedule = [];

  schedRows.forEach(row => {
    const period = row.querySelector('.quote-sched-period')?.value.trim() || '';
    const phase = row.querySelector('.quote-sched-phase')?.value.trim() || '';
    const actions = row.querySelector('.quote-sched-actions')?.value.trim() || '';
    const goal = row.querySelector('.quote-sched-goal')?.value.trim() || '';

    if (period || phase || actions || goal) {
      schedule.push({ period, phase, actions, goal });
    }
  });

  const totals = calculateQuoteTotals();
  const scopeNotes = document.getElementById('quoteScopeNotes')?.value.trim() || '';
  const scheduleTitle = document.getElementById('quoteScheduleTitle')?.value.trim() || '1. PLAN Y ALCANCE DEL SERVICIO (Visita Quincenal de Control)';
  const city = document.getElementById('quoteCity')?.value.trim() || 'Barranquilla';
  const subject = document.getElementById('quoteSubject')?.value.trim() || 'Propuesta Comercial de Servicio integral de aseo';

  p.quoteData = {
    city,
    subject,
    items,
    schedule,
    scopeNotes,
    scheduleTitle,
    totals,
    createdAt: p.quoteData?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Actualizar el valor estimado comercial del prospecto con el total cotizado
  p.estimatedValue = formatCurrencyCOP(totals.total);

  // Actualizar estado a cotizando si estaba en nuevo o contactado
  if (p.status === 'nuevo' || p.status === 'contactado') {
    p.status = 'cotizando';
  }

  // Actualizar resumen de servicios
  const descs = items.map(i => i.desc).filter(Boolean);
  if (descs.length > 0) {
    p.service = descs.join(' • ');
  }

  saveProspectsToStorage();
  if (window.firebaseSync) {
    window.firebaseSync.saveDoc('prospects', p.id, p);
  }

  renderProspects();
  updateCounters();

  // Si el drawer está abierto en este prospecto, refrescar sus campos
  const drawerEstimatedValue = document.getElementById('drawerEstimatedValue');
  if (drawerEstimatedValue && currentDrawerEntity && currentDrawerEntity.id === p.id) {
    drawerEstimatedValue.value = p.estimatedValue;
  }

  closeProspectQuoteModal();
  openProspectQuotePdfModal(p);
  showToast(`¡Cotización para "${p.company}" generada con éxito por ${p.estimatedValue}!`);
};

// ===================================================================
// VISTA PREVIA Y DESCARGA DE COTIZACIÓN EN PDF
// ===================================================================

function buildOfficialLetterheadFooterHtml() {
  const footerSrc = window.AMBI_FOOTER_BASE64 || 'img/membrete-footer.png';
  return `
    <div style="width:100%; display:flex; align-items:flex-end; justify-content:flex-end; gap:18px; box-sizing:border-box; margin-top:auto;">
      <div style="padding-bottom:26px; font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; color: #767171; white-space:nowrap;">
        <span>+57 3203414088</span>
        <span style="margin-left: 22px;">Email: <span style="color:#0563C1; text-decoration:underline;">comercial@ambisoluciones.com</span></span>
      </div>
      <img src="${footerSrc}" alt="Pie de página Ambisoluciones" style="width:315px; height:auto; display:block; flex-shrink:0;">
    </div>
  `;
}

// La vista previa, descarga e impresión de cotizaciones (formato Word oficial
// tamaño carta con membrete) están en js/quote-pdf.js.


