/**
 * CONFIGURACIÓN · REGISTRO DE ACTIVIDADES (visita del técnico a un cliente)
 * Tomado del formato impreso "Registro de actividades" de Ambisoluciones.
 *
 * Cada modalidad tiene sus actividades. qty/detail son los datos que acompañan
 * a la casilla (área en m², cantidad, áreas intervenidas, detalles…).
 * match: si los servicios de la orden coinciden, la modalidad se abre ya marcada.
 */
const ActivityForm = Object.freeze({
  groups: [
    {
      key: 'plagas', label: 'Control de plagas', icon: 'bug',
      match: /plaga|fumiga|roedor|desrat|insect|cucarach|mosc|zancudo|termita|nebuliz|aspersi|\bmip\b/i,
      items: [
        { key: 'aspersion', label: 'Aspersión y/o nebulización', qty: 'Área (m²)', detail: 'Área(s)' },
        { key: 'roedores', label: 'Control de roedores', qty: 'Área (m²)', detail: 'Área(s)' },
        { key: 'gel', label: 'Aplicación de gel', qty: 'Área (m²)', detail: 'Área(s)' },
        { key: 'desinsectacion', label: 'Desinsectación', qty: 'Área (m²)', detail: 'Área(s)' }
      ]
    },
    {
      key: 'venta', label: 'Venta de productos / equipos', icon: 'package',
      match: /venta|suministro|dispensador|trampa/i,
      items: [
        { key: 'dispensadores', label: 'Dispensadores / trampas', qty: 'Cantidad', detail: 'Detalles' },
        { key: 'quimicos', label: 'Productos químicos / cebos', qty: 'Cantidad', detail: 'Detalles' }
      ]
    },
    {
      key: 'asesoria', label: 'Asesoría y consultoría', icon: 'clipboard-list',
      match: /asesor|consultor|residuo|pgirs|respel|diagn[oó]stico|sostenib|capacita|ambiental/i,
      items: [
        { key: 'residuos', label: 'Manejo de residuos' },
        { key: 'diagnostico', label: 'Diagnóstico ambiental' },
        { key: 'sostenibilidad', label: 'Planes de sostenibilidad' },
        { key: 'capacitacion', label: 'Capacitación / seguimiento' },
        { key: 'otros', label: 'Otros', detail: '¿Cuál?' }
      ]
    }
  ],
  // Topes (también en firestore.rules)
  maxRows: 40,
  maxText: 200
});
