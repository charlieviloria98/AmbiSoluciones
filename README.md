# Ambisoluciones · CRM

CRM comercial y operativo de **Ambisoluciones S.A.S.** (servicios ambientales: control de plagas, residuos, aseo).

## Ejecutar en local
```bash
npm start        # http://localhost:3000
```
También se puede abrir `index.html` directamente. Los datos se sincronizan con Firebase Firestore (proyecto `ambisoluciones-crm`) y se guardan en el navegador para trabajar sin conexión.

## Publicar
```bash
firebase deploy --only hosting
```

## Módulos
- **Dashboard**: indicadores, embudo por etapa, próximas citas, demanda de servicios y operación.
- **Prospectos**: lista o pipeline (arrastrar y soltar), cotizaciones con PDF en membrete oficial.
- **Clientes activos**: estado operativo, visitas técnicas y orden de trabajo en PDF.
- **Finalizados**, **Agenda**, **Catálogo de servicios** y **Papelera**.
- Búsqueda global con `Ctrl + K`, notificaciones, exportación a CSV.

## Arquitectura (MVC, JavaScript sin compilación)
```
js/config        configuración de la app y Firebase
js/core          utilidades, bus de eventos, sincronización con la nube, colección base
js/data          datos de ejemplo
js/models        un modelo por entidad
js/services      reglas de negocio (crm.service), motor PDF y orden de trabajo
js/views         generan el HTML de cada módulo
js/controllers   acciones del usuario
js/app.js        arranque
```
