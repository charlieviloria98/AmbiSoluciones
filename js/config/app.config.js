/**
 * AMBISOLUCIONES CRM · CONFIGURACIÓN GENERAL
 * Constantes de negocio y de interfaz compartidas por toda la aplicación.
 */
const AppConfig = Object.freeze({
  company: {
    name: 'Ambisoluciones S.A.S.',
    shortName: 'Ambisoluciones',
    commercialDirector: 'Diego Martinez',
    phone: '3203414088',
    email: 'comercial@ambisoluciones.com'
  },

  user: {
    name: 'Charlie Daniel',
    role: 'Director Comercial',
    initials: 'CD'
  },

  // Rutas (pestañas) de la aplicación
  routes: {
    dashboard: { title: 'Dashboard', icon: 'layout-dashboard' },
    prospects: { title: 'Prospectos', icon: 'target' },
    clients: { title: 'Clientes activos', icon: 'building-2' },
    'finished-clients': { title: 'Clientes finalizados', icon: 'archive' },
    calendar: { title: 'Agenda', icon: 'calendar-days' },
    catalog: { title: 'Catálogo de servicios', icon: 'package' },
    trash: { title: 'Papelera', icon: 'trash-2' }
  },
  defaultRoute: 'dashboard',

  // Colores disponibles para los estados del embudo
  statusColors: {
    emerald: { label: 'Verde', badge: 'badge--green', dot: 'dot--green', hex: '#22A25A' },
    blue: { label: 'Azul', badge: 'badge--blue', dot: 'dot--blue', hex: '#3B82F6' },
    amber: { label: 'Ámbar', badge: 'badge--amber', dot: 'dot--amber', hex: '#F59E0B' },
    orange: { label: 'Naranja', badge: 'badge--orange', dot: 'dot--orange', hex: '#F97316' },
    purple: { label: 'Púrpura', badge: 'badge--purple', dot: 'dot--purple', hex: '#8B5CF6' },
    red: { label: 'Rojo', badge: 'badge--red', dot: 'dot--red', hex: '#EF4444' },
    gray: { label: 'Gris', badge: 'badge--gray', dot: 'dot--gray', hex: '#9CA3AF' }
  },

  // Estados operativos de los clientes activos
  clientStatuses: [
    { id: 'por_programar', name: 'Por programar visita', short: 'Por programar', color: 'amber', icon: 'calendar-clock' },
    { id: 'en_ejecucion', name: 'En ejecución técnica', short: 'En ejecución', color: 'blue', icon: 'hard-hat' },
    { id: 'por_facturar', name: 'Listo para facturar', short: 'Por facturar', color: 'purple', icon: 'receipt' }
  ],

  // Tipos de cita
  meetingTypes: {
    prospect: [
      'Visita técnica de inspección',
      'Reunión de presentación de cotización',
      'Reunión de negociación y cierre',
      'Llamada de seguimiento'
    ],
    client: [
      'Visita de ejecución técnica (cuadrilla)',
      'Inspección y diagnóstico técnico',
      'Auditoría y certificación de salubridad',
      'Mantenimiento periódico programado'
    ]
  },

  serviceThemes: {
    emerald: 'Verde (ambiental)',
    amber: 'Ámbar (plagas / fumigación)',
    blue: 'Azul (residuos / agua)',
    purple: 'Púrpura (especializado)'
  },

  serviceIcons: {
    bug: 'Plagas / insectos',
    leaf: 'Ambiental / sostenible',
    'trash-2': 'Residuos',
    droplet: 'Agua / vertimientos',
    'shield-check': 'Certificación / salubridad',
    sparkles: 'Desinfección / limpieza',
    'file-spreadsheet': 'Plan general'
  },

  ivaRate: 0.19,
  storagePrefix: 'ambi_'
});
