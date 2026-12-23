/**
 * CONFIGURACIÓN · LISTAS DE CHEQUEO DE LA VISITA TÉCNICA (pre-cotización)
 * Una por línea de negocio, tomadas de los formatos impresos de Ambisoluciones:
 *  - AMB  · Control de plagas (MIP)
 *  - AMIU · Servicio integral de aseo (manejo de residuos)
 *  - AMBC · Asesorías y consultorías
 *
 * Tipos de campo:
 *  text | number | money | textarea  → un valor (money se formatea en pesos)
 *  radio  { options }                → una opción
 *  yesno                             → Sí / No
 *  checks { options, qty?, other? }  → varias opciones; con qty cada opción lleva su cantidad
 *                                      (m², kg/mes…); con other se agrega "Otro: ____"
 *  radio también ofrece "Otra: ____"; feeds/calc arman un total (calc multiplica los campos listados).
 * En cada grupo de casillas se pueden añadir opciones, en cada sección ítems propios
 * y al final checklists (secciones) nuevas: se guardan en answers.__extra y answers.__sections.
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
        id: 'datos',
        title: 'Datos y actividad económica',
        fields: [
          { key: 'cliente', label: 'Cliente', type: 'text', prefill: 'company', span: true },
          { key: 'contacto', label: 'Contacto / Tel', type: 'text', prefill: 'contact', span: true },
          { key: 'actividad', label: 'Actividad económica', type: 'checks', span: true, other: true,
            options: ['Alimentos', 'Manufactura', 'Industrial', 'Salud (clínica/hospital)', 'Centro comercial', 'Zona franca', 'Puerto'] }
        ]
      },
      {
        id: 'areas',
        title: 'Áreas (m²), personal y condiciones SST',
        fields: [
          { key: 'areas', label: 'Áreas a intervenir', type: 'checks', span: true, qty: 'm²',
            options: ['Bodega', 'Oficina', 'Producción', 'Áreas comunes / exteriores'] },
          { key: 'tecnicos', label: 'N° técnicos', type: 'number' },
          { key: 'horas', label: 'Horas de ejecución', type: 'number' },
          { key: 'frecuencia', label: 'Frecuencia', type: 'radio', span: true, options: ['Única', 'Quincenal', 'Mensual', 'Bimestral', 'Trimestral'] },
          { key: 'horario', label: 'Horario', type: 'checks', span: true, options: ['Día', 'Noche'] },
          { key: 'altura', label: 'Trabajo en altura', type: 'yesno' },
          { key: 'siso', label: 'Requiere SISO', type: 'yesno' },
          { key: 'confinados', label: 'Espacio confinado', type: 'yesno' },
          { key: 'dotacion', label: 'Exige dotación especial', type: 'yesno' }
        ]
      },
      {
        id: 'servicios',
        title: 'Servicios y plagas a controlar',
        fields: [
          { key: 'servicios', label: 'Servicios', type: 'checks', span: true,
            options: ['Aspersión', 'Nebulización', 'Desratización', 'Gel', 'Control de moscas', 'Control de ofidios',
              'Control de palomas', 'Aplicación larvicida', 'Desinfección', 'Gasificación'] },
          { key: 'plagas', label: 'Plagas detectadas', type: 'checks', span: true,
            options: ['Cucarachas', 'Roedores', 'Moscas', 'Hormigas', 'Zancudos', 'Termitas', 'Aves'] },
          { key: 'otrasPlagas', label: 'Otras plagas', type: 'text', span: true }
        ]
      },
      {
        id: 'productos',
        title: 'Productos y cantidad promedio a utilizar',
        fields: [
          { key: 'insecticida', label: 'Insecticida (tipo / cant.)', type: 'text' },
          { key: 'pegamentos', label: 'Pegamentos / gel (cant.)', type: 'text' },
          { key: 'cebos', label: 'Cebos (tipo / cant.)', type: 'text' },
          { key: 'larvicida', label: 'Larvicida (cant.)', type: 'text' },
          { key: 'desinfectante', label: 'Desinfectante / gas (cant.)', type: 'text' },
          { key: 'otroProducto', label: 'Otro producto (cant.)', type: 'text' }
        ]
      },
      {
        id: 'equipos',
        title: 'Equipos e insumos requeridos (cantidad)',
        fields: [
          { key: 'lamparasUV', label: 'Lámparas UV', type: 'number' },
          { key: 'laminas', label: 'Láminas lámpara', type: 'number' },
          { key: 'estaciones', label: 'Estaciones monitoreo roedores', type: 'number' },
          { key: 'trampaPegamento', label: 'Trampa de pegamento', type: 'number' },
          { key: 'trampaImpacto', label: 'Trampa de impacto', type: 'number' },
          { key: 'otrosEquipos', label: 'Otros equipos', type: 'text' }
        ]
      },
      {
        id: 'logistica',
        title: 'Logística, viáticos y costos adicionales',
        fields: [
          { key: 'transporte', label: 'Transporte / vehículo', type: 'yesno' },
          { key: 'transporteValor', label: 'Valor transporte', type: 'money' },
          { key: 'alimentacion', label: 'Alimentación', type: 'yesno' },
          { key: 'alimentacionValor', label: 'Valor alimentación', type: 'money' },
          { key: 'hotel', label: 'Hotel', type: 'yesno' },
          { key: 'hotelDias', label: 'N° días de hotel', type: 'number', feeds: true },
          { key: 'hotelValorDia', label: 'Valor día hotel', type: 'money' },
          { key: 'hotelTotal', label: 'Total hotel (días × valor día)', type: 'money', calc: ['hotelDias', 'hotelValorDia'] },
          { key: 'costosAdicionales', label: 'Costos adicionales', type: 'money', span: true },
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
        id: 'datos',
        title: 'Datos generales del cliente',
        fields: [
          { key: 'cliente', label: 'Cliente / razón social', type: 'text', prefill: 'company', span: true },
          { key: 'contacto', label: 'Contacto / Tel', type: 'text', prefill: 'contact', span: true },
          { key: 'direccion', label: 'Dirección / sede', type: 'text', prefill: 'address', span: true },
          { key: 'actividad', label: 'Actividad económica', type: 'text', span: true }
        ]
      },
      {
        id: 'residuos',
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
        id: 'logistica',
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
        id: 'certificaciones',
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
        id: 'datos',
        title: 'Datos generales del cliente',
        fields: [
          { key: 'cliente', label: 'Cliente / razón social', type: 'text', prefill: 'company', span: true },
          { key: 'contacto', label: 'Contacto / Tel', type: 'text', prefill: 'contact', span: true },
          { key: 'direccion', label: 'Dirección / sede', type: 'text', prefill: 'address', span: true },
          { key: 'actividad', label: 'Actividad económica', type: 'text', span: true }
        ]
      },
      {
        id: 'alcance',
        title: 'Alcance del servicio solicitado',
        fields: [
          { key: 'alcance', label: 'Servicios solicitados', type: 'checks', span: true, other: true,
            options: ['Diagnóstico ambiental', 'Implementación PGIRS', 'Trámites y licencias', 'Capacitaciones', 'Auditorías', 'Sostenibilidad / SG-SST'] }
        ]
      },
      {
        id: 'tamano',
        title: 'Tamaño de la operación',
        fields: [
          { key: 'sedes', label: 'N° de sedes', type: 'number' },
          { key: 'empleados', label: 'N° de empleados', type: 'number' },
          { key: 'horas', label: 'Horas estimadas de consultoría', type: 'number' },
          { key: 'riesgo', label: 'Nivel de riesgo', type: 'radio', options: ['Bajo', 'Medio', 'Alto'] }
        ]
      },
      {
        id: 'modalidad',
        title: 'Modalidad y entregables',
        fields: [
          { key: 'modalidad', label: 'Modalidad', type: 'radio', span: true, options: ['Puntual', 'Mensual', 'Proyecto cerrado'] },
          { key: 'entregables', label: 'Entregables', type: 'checks', span: true, options: ['Informe técnico', 'Plan de acción', 'Certificaciones'] },
          { key: 'autoridad', label: 'Gestión ante autoridad ambiental (EPA/CRA)', type: 'yesno', span: true }
        ]
      },
      {
        id: 'observaciones',
        title: 'Observaciones y requerimientos específicos',
        fields: [
          { key: 'observaciones', label: 'Observaciones', type: 'textarea', span: true }
        ]
      }
    ]
  }
});
