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
    email: 'comercial@ambisoluciones.com',
    // Datos del formato "Registro de actividades"
    nit: '901372659-7',
    servicePhone: '3003279878',
    serviceEmail: 'gerencia@ambisoluciones.com'
  },

  // Roles del sistema: qué módulos ve cada uno y con cuál inicia
  roles: {
    admin: { label: 'Administrador', icon: 'shield-check', badge: 'red', home: 'dashboard' },
    gerente: { label: 'Gerencia', icon: 'briefcase', badge: 'blue', home: 'dashboard' },
    contador: { label: 'Contador', icon: 'calculator', badge: 'purple', home: 'accounting' },
    tecnico: { label: 'Técnico', icon: 'hard-hat', badge: 'amber', home: 'my-day' }
  },

  // Rutas (pestañas) de la aplicación y roles que pueden abrirlas
  routes: {
    dashboard: { title: 'Dashboard', icon: 'layout-dashboard', roles: ['admin', 'gerente'] },
    prospects: { title: 'Prospectos', icon: 'target', roles: ['admin', 'gerente'] },
    clients: { title: 'Clientes activos', icon: 'building-2', roles: ['admin', 'gerente', 'contador'] },
    'finished-clients': { title: 'Clientes finalizados', icon: 'archive', roles: ['admin', 'gerente', 'contador'] },
    calendar: { title: 'Agenda', icon: 'calendar-days', roles: ['admin', 'gerente'] },
    schedule: { title: 'Calendario', icon: 'calendar-range', roles: ['admin', 'gerente'] },
    'work-orders': { title: 'Órdenes de servicio', icon: 'clipboard-check', roles: ['admin', 'gerente', 'contador'] },
    'my-day': { title: 'Trabajos del día', icon: 'sun', roles: ['tecnico'] },
    'my-calendar': { title: 'Mi calendario', icon: 'calendar-range', roles: ['tecnico', 'contador'] },
    'my-orders': { title: 'Mis asignaciones', icon: 'clipboard-list', roles: ['tecnico'] },
    accounting: { title: 'Resumen financiero', icon: 'calculator', roles: ['admin', 'contador'] },
    billing: { title: 'Facturación', icon: 'receipt', roles: ['admin', 'contador'] },
    'tech-payments': { title: 'Pagos a técnicos', icon: 'hand-coins', roles: ['admin', 'contador'] },
    ledger: { title: 'Libros y registros', icon: 'book-open', roles: ['admin', 'contador'] },
    statements: { title: 'Estados financieros', icon: 'file-bar-chart', roles: ['admin', 'contador'] },
    taxes: { title: 'Impuestos', icon: 'landmark', roles: ['admin', 'contador'] },
    payroll: { title: 'Nómina y tesorería', icon: 'wallet', roles: ['admin', 'contador'] },
    'accounting-settings': { title: 'Sistema contable', icon: 'settings-2', roles: ['admin', 'contador'] },
    users: { title: 'Usuarios y roles', icon: 'users-round', roles: ['admin'] },
    checklists: { title: 'Configuración operativa', icon: 'list-checks', roles: ['admin', 'gerente'] },
    trash: { title: 'Papelera', icon: 'trash-2', roles: ['admin', 'gerente'] }
  },
  defaultRoute: 'dashboard',

  // Secciones del menú lateral (cada rol solo ve las rutas que tiene permitidas)
  navSections: [
    { title: 'General', routes: ['dashboard'] },
    { title: 'Mi trabajo', routes: ['my-day', 'my-calendar', 'my-orders'] },
    { title: 'Comercial', routes: ['prospects', 'clients', 'finished-clients'] },
    { title: 'Operación', routes: ['calendar', 'schedule', 'work-orders'] },
    { title: 'Contabilidad', routes: ['accounting', 'billing', 'tech-payments', 'ledger', 'statements', 'taxes', 'payroll', 'accounting-settings'] },
    { title: 'Administración', routes: ['users', 'checklists', 'trash'] }
  ],

  // Contador del menú lateral de cada ruta (id del elemento)
  navCounts: {
    prospects: 'navCountProspects',
    clients: 'navCountClients',
    'finished-clients': 'navCountFinished',
    calendar: 'navCountAgenda',
    'work-orders': 'navCountWorkOrders',
    'my-day': 'navCountMyDay',
    'my-orders': 'navCountMyOrders',
    trash: 'navCountTrash'
  },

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

  // Paleta para identificar a cada técnico en el calendario
  technicianColors: ['#16A34A', '#2563EB', '#D97706', '#7C3AED', '#DC2626', '#0891B2', '#DB2777', '#65A30D', '#EA580C', '#4F46E5'],

  // Disponibilidad laboral por defecto (días 0=domingo … 6=sábado)
  defaultAvailability: { days: [1, 2, 3, 4, 5, 6], start: '07:00', end: '17:00' },
  weekDays: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
  visitDurations: [30, 60, 90, 120, 180, 240, 360, 480],

  // Estados de una orden de servicio (asignación al técnico)
  workOrderStatuses: {
    asignada: { label: 'Asignada', badge: 'blue', icon: 'clipboard-list' },
    en_progreso: { label: 'En progreso', badge: 'amber', icon: 'loader' },
    completada: { label: 'Completada', badge: 'green', icon: 'check-circle-2' },
    cancelada: { label: 'Cancelada', badge: 'gray', icon: 'x-circle' }
  },

  // Listas de chequeo por defecto según el tipo de servicio (editables en "Listas de chequeo")
  defaultChecklists: {
    plagas: [
      'Inspección perimetral e identificación de focos',
      'Verificación del uso de EPP completo',
      'Aspersión focalizada en zonas críticas',
      'Aplicación de gel en grietas y hendiduras',
      'Revisión y cebado de estaciones de roedores',
      'Termonebulización de cielos rasos y ductos (si aplica)',
      'Señalización de áreas tratadas',
      'Retiro y disposición de empaques de insumos',
      'Recomendaciones de saneamiento al cliente'
    ],
    residuos: [
      'Verificación de contenedores rotulados',
      'Separación en la fuente revisada',
      'Pesaje de residuos en sitio',
      'Cargue con EPP completo',
      'Diligenciamiento del manifiesto de carga',
      'Limpieza del área de acopio',
      'Entrega de copia del manifiesto al cliente'
    ],
    ambiental: [
      'Reunión de apertura con el responsable',
      'Revisión documental de permisos vigentes',
      'Inspección de vertimientos y puntos de descarga',
      'Registro fotográfico de hallazgos',
      'Toma de muestras (si aplica)',
      'Reunión de cierre y compromisos'
    ],
    aseo: [
      'Barrido y trapeado de áreas comunes',
      'Limpieza y desinfección de baños',
      'Desinfección de superficies de contacto',
      'Limpieza de vidrios y ventanas',
      'Recolección y disposición de basuras',
      'Reposición de insumos de aseo'
    ],
    general: [
      'Inspección inicial del sitio',
      'Ejecución de las actividades contratadas',
      'Verificación de calidad del trabajo',
      'Orden y limpieza del área intervenida'
    ]
  },

  // EPP y requisitos de ingreso que la gerencia puede exigir en una visita
  ppeOptions: [
    'Casco', 'Gafas de seguridad', 'Guantes de nitrilo', 'Respirador con filtros', 'Tapabocas N95',
    'Overol / traje de protección', 'Botas de seguridad', 'Protección auditiva', 'Arnés (trabajo en alturas)',
    'Carné y planilla de seguridad social (ARL)', 'Curso de alturas vigente', 'Fichas técnicas y hojas de seguridad'
  ],

  ivaRate: 0.19,
  storagePrefix: 'ambi_'
});
