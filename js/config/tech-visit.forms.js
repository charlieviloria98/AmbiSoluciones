/**
 * CONFIGURACIÓN · LISTAS DE CHEQUEO DE LA VISITA TÉCNICA (pre-cotización)
 * Una por línea de negocio, tomadas de los formatos impresos de Ambisoluciones:
 *  - AMB  · Control de plagas (MIP)
 *  - AMIU · Servicio integral de aseo (manejo de residuos)
 *  - AMBC · Asesorías y consultorías
 *
 * Tipos de campo:
 *  text | number | textarea          → un valor
 *  radio  { options }                → una opción
 *  yesno                             → Sí / No
 *  checks { options, qty?, other? }  → varias opciones; con qty cada opción lleva su cantidad
 *                                      (m², kg/mes…); con other se agrega "Otro: ____"
 * El campo prefill toma el dato inicial del prospecto/cita: company | contact | address.
 */
const TechVisitForms = Object.freeze({
  AMB: {
    code: 'AMB',
    label: 'Control de plagas',
    title: 'Check list visita técnica y cotización MIP',
    icon: 'bug',
    tone: 'amber',
    sections: [
      {
        title: 'Datos y actividad económica',
        fields: [
          { key: 'cliente', label: 'Cliente', type: 'text', prefill: 'company', span: true },
          { key: 'contacto', label: 'Contacto / Tel', type: 'text', prefill: 'contact', span: true },
          { key: 'actividad', label: 'Actividad económica', type: 'checks', span: true, other: true,
            options: ['Alimentos', 'Manufactura', 'Industrial', 'Salud (clínica/hospital)', 'Centro comercial', 'Zona franca', 'Puerto'] }
        ]
      },
      {
        title: 'Áreas y dimensiones',
        fields: [
          { key: 'areas', label: 'Áreas a intervenir', type: 'checks', span: true, qty: 'm²',
            options: ['Bodega', 'Oficina', 'Producción', 'Áreas comunes', 'Exteriores'] }
        ]
      },
      {
        title: 'Condiciones operativas y SST',
        fields: [
          { key: 'altura', label: 'Trabajo en altura', type: 'yesno' },
          { key: 'siso', label: 'Requiere SISO', type: 'yesno' },
          { key: 'confinados', label: 'Espacios confinados', type: 'yesno' },
          { key: 'dotacion', label: 'Exige dotación especial', type: 'yesno' },
          { key: 'horario', label: 'Horario', type: 'checks', span: true, options: ['Día', 'Noche'] }
        ]
      },
      {
        title: 'Dimensionamiento para precio',
        fields: [
          { key: 'tecnicos', label: 'N° técnicos requeridos', type: 'number' },
          { key: 'horas', label: 'Horas estimadas del servicio', type: 'number' },
          { key: 'frecuencia', label: 'Frecuencia', type: 'radio', span: true, options: ['Única', 'Mensual', 'Quincenal'] },
          { key: 'servicios', label: 'Servicios', type: 'checks', span: true, other: true,
            options: ['Aspersión', 'Nebulización', 'Desratización', 'Gel'] }
        ]
      },
      {
        title: 'Plagas detectadas y observaciones',
        fields: [
          { key: 'plagas', label: 'Plagas detectadas', type: 'checks', span: true,
            options: ['Cucarachas', 'Roedores', 'Moscas', 'Hormigas', 'Zancudos', 'Termitas', 'Aves'] },
          { key: 'otrasPlagas', label: 'Otras plagas (especificar)', type: 'text', span: true },
          { key: 'observaciones', label: 'Observaciones', type: 'textarea', span: true }
        ]
      }
    ]
  },

  AMIU: {
    code: 'AMIU',
    label: 'Servicio integral de aseo',
    title: 'Check list visita técnica manejo de residuos',
    icon: 'recycle',
    tone: 'blue',
    sections: [
      {
        title: 'Datos generales del cliente',
        fields: [
          { key: 'cliente', label: 'Cliente / razón social', type: 'text', prefill: 'company', span: true },
          { key: 'contacto', label: 'Contacto / Tel', type: 'text', prefill: 'contact', span: true },
          { key: 'direccion', label: 'Dirección / sede', type: 'text', prefill: 'address', span: true },
          { key: 'actividad', label: 'Actividad económica', type: 'text', span: true }
        ]
      },
      {
        title: 'Clasificación y cantidad de residuos',
        fields: [
          { key: 'residuos', label: 'Tipos de residuo', type: 'checks', span: true, qty: 'kg/mes', other: true,
            options: [
              'Aprovechables (cartón, plástico, vidrio, metal)',
              'Ordinarios / no aprovechables',
              'Orgánicos',
              'Peligrosos (RESPEL: aceites, químicos, luminarias)',
              'Especiales / escombros / hospitalarios'
            ] }
        ]
      },
      {
        title: 'Frecuencia y logística de recolección',
        fields: [
          { key: 'frecuencia', label: 'Frecuencia', type: 'radio', span: true, options: ['Diaria', 'Semanal', 'Quincenal', 'Mensual', 'Por evento'] },
          { key: 'accesoCamion', label: 'Acceso para camión', type: 'yesno' },
          { key: 'pesaje', label: 'Requiere pesaje en sitio', type: 'yesno' },
          { key: 'canecas', label: 'Suministro de canecas / contenedores', type: 'yesno' },
          { key: 'distancia', label: 'Distancia acopio a cargue (mts)', type: 'number' }
        ]
      },
      {
        title: 'Certificaciones y observaciones',
        fields: [
          { key: 'certificaciones', label: 'Certificaciones requeridas', type: 'checks', span: true,
            options: ['Manifiesto de recolección', 'Certificado de disposición final', 'Certificado de aprovechamiento'] },
          { key: 'observaciones', label: 'Observaciones', type: 'textarea', span: true }
        ]
      }
    ]
  },

  AMBC: {
    code: 'AMBC',
    label: 'Asesorías y consultorías',
    title: 'Check list visita técnica asesoría y consultoría',
    icon: 'clipboard-list',
    tone: 'purple',
    sections: [
      {
        title: 'Datos generales del cliente',
        fields: [
          { key: 'cliente', label: 'Cliente / razón social', type: 'text', prefill: 'company', span: true },
          { key: 'contacto', label: 'Contacto / Tel', type: 'text', prefill: 'contact', span: true },
          { key: 'direccion', label: 'Dirección / sede', type: 'text', prefill: 'address', span: true },
          { key: 'actividad', label: 'Actividad económica', type: 'text', span: true }
        ]
      },
      {
        title: 'Alcance del servicio solicitado',
        fields: [
          { key: 'alcance', label: 'Servicios solicitados', type: 'checks', span: true, other: true,
            options: ['Diagnóstico ambiental', 'Implementación PGIRS', 'Trámites y licencias', 'Capacitaciones', 'Auditorías', 'Sostenibilidad / SG-SST'] }
        ]
      },
      {
        title: 'Tamaño de la operación',
        fields: [
          { key: 'sedes', label: 'N° de sedes', type: 'number' },
          { key: 'empleados', label: 'N° de empleados', type: 'number' },
          { key: 'horas', label: 'Horas estimadas de consultoría', type: 'number' },
          { key: 'riesgo', label: 'Nivel de riesgo', type: 'radio', options: ['Bajo', 'Medio', 'Alto'] }
        ]
      },
      {
        title: 'Modalidad y entregables',
        fields: [
          { key: 'modalidad', label: 'Modalidad', type: 'radio', span: true, options: ['Puntual', 'Mensual', 'Proyecto cerrado'] },
          { key: 'entregables', label: 'Entregables', type: 'checks', span: true, options: ['Informe técnico', 'Plan de acción', 'Certificaciones'] },
          { key: 'autoridad', label: 'Gestión ante autoridad ambiental (EPA/CRA)', type: 'yesno', span: true }
        ]
      },
      {
        title: 'Observaciones y requerimientos específicos',
        fields: [
          { key: 'observaciones', label: 'Observaciones', type: 'textarea', span: true }
        ]
      }
    ]
  }
});
