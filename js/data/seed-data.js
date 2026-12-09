/**
 * AMBISOLUCIONES CRM · DATOS INICIALES
 * - Etapas del embudo y servicios: configuración base que el administrador
 *   carga en una base vacía.
 * - Prospectos, clientes, finalizados y citas: DATOS DE EJEMPLO que solo se usan
 *   en las pruebas con emuladores (?emulador). En producción nunca se cargan,
 *   para que lo que el usuario borra no vuelva a aparecer.
 */
const DEMO_DATA = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]emulador(=|&|$)/.test(location.search);

const SeedData = (() => {
  const prospects = [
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

  const clients = [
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

  const finishedClients = [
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

  const appointments = [
  {
    id: 'APT-101',
    entityType: 'prospect',
    entityId: 'P-101',
    company: 'Hotel Dann Carlton',
    contactPerson: 'Ing. Roberto Mendoza',
    phone: '315 489 2201',
    date: Utils.todayISO(0),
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
    date: Utils.todayISO(1),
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
    date: Utils.todayISO(3),
    time: '09:00 AM',
    meetingType: 'Visita Técnica de Inspección',
    objective: 'Presentar equipo de ingenieros para auditoría de vertimientos industriales.',
    service: 'Asesorías y Consultorías Ambientales',
    address: 'Autopista Sur Km 8, Parque Industrial'
  }
];

  const services = [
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

  const statuses = [
  { id: 'sin_contacto', name: 'Sin Contacto Aún', color: 'gray' },
  { id: 'cotizando', name: 'Cotizando / Enviada', color: 'blue' },
  { id: 'reunion', name: 'Reunión Agendada', color: 'amber' },
  { id: 'seguimiento', name: 'En Seguimiento', color: 'orange' }
];

  return { prospects, clients, finishedClients, appointments, services, statuses };
})();
