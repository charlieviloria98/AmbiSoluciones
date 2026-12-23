# Ambisoluciones · CRM

CRM comercial, operativo y contable de **Ambisoluciones S.A.S.** (servicios ambientales: control de plagas, residuos, aseo).

## Roles
| Rol | Qué ve y qué hace |
|---|---|
| **Administrador** | Todo. Crea usuarios, asigna roles, activa o desactiva el acceso. |
| **Gerencia** | Prospectos, clientes, agenda y calendario. Asigna visitas a los técnicos, define sus tareas, supervisa las órdenes, gestiona el color y la disponibilidad de cada técnico y la firma de la gerencia. |
| **Contador** | Consulta clientes y trabajos realizados. Su calendario de reuniones. Facturación, pagos a técnicos, libros y registros, estados financieros, impuestos, nómina y tesorería, sistema contable. |
| **Técnico** | Trabajos del día, su calendario (visitas y reuniones) y sus asignaciones: lista de chequeo, fotos y evidencias, firma del cliente y acta PDF con las firmas del cliente, el técnico y la gerencia. **No ve precios ni costos.** |

Los permisos se aplican en `firestore.rules`: aunque alguien manipule la aplicación, Firestore solo entrega a cada rol lo que le corresponde.

## Puesta en marcha (una sola vez)
1. En la consola de Firebase → *Authentication* → *Sign-in method*, habilita **Correo electrónico/contraseña**.
2. Publica las reglas y el sitio:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,hosting
   ```
   ⚠️ Desde ese momento solo entran usuarios con sesión y rol.
3. Abre la aplicación y elige **Configurar administrador inicial**. La primera cuenta que se registre queda como administrador; después esa opción desaparece.
4. En **Usuarios y roles** crea las cuentas de gerencia, contabilidad y técnicos (cada uno recibe una contraseña temporal y puede cambiarla con *¿Olvidaste tu contraseña?*).
5. En **Configuración operativa** carga la firma de la gerencia y ajusta las listas de chequeo.

## Flujo de trabajo
1. El prospecto se convierte en cliente → se abre el **asistente de asignación**: disponibilidad del cliente, técnicos sugeridos con sus espacios libres, tareas según los servicios y la cotización.
2. La visita ocupa su espacio en el **Calendario** con el color del técnico y genera una **orden de servicio**.
3. El técnico la inicia (queda la **hora de entrada**), llena el **registro de actividades** (modalidad, actividades con área o cantidad y productos utilizados), marca la lista de chequeo, sube fotos (hallazgos o evidencia), recoge la firma del cliente y descarga el **acta PDF** con el formato *Registro de actividades* (`js/config/activity.forms.js`).
4. La gerencia ve la visita completada y el cliente pasa a *Por facturar*; el contador la factura desde **Facturación**, lo que alimenta libros, estados financieros e impuestos.
5. Las **notificaciones** avisan las visitas y reuniones de hoy, mañana y los próximos días; al hacer clic se marcan como leídas. Antes de cada una aparece un recordatorio flotante que se cierra con un clic.

### Reuniones en el calendario
- **Todos los roles** pueden agendar reuniones internas con **Nueva reunión** o haciendo clic en un espacio libre del calendario (la gerencia y la administración eligen entre *visita o cita con cliente* y *reunión interna*).
- La reunión aparece en el calendario del organizador y de sus invitados, con borde punteado y el **color de quien la organiza**. Cada persona del equipo tiene su color.
- La gerencia y la administración ven las reuniones de todo el equipo y pueden filtrar por persona; el contador y el técnico ven solo las reuniones en las que participan.
- Las reuniones ocupan el espacio de cada participante: el asistente de asignación no sugiere a un técnico en una hora en la que tiene reunión.
- El técnico no ve la lista del equipo, así que sus reuniones quedan solo en su calendario; para reuniones con técnicos, la gerencia las crea y los invita.

### Visita técnica antes de cotizar
- Al abrir la notificación o el recordatorio de una **Visita técnica de inspección** de un prospecto aparece el módulo **Visita técnica**: se elige el área (**Control de plagas · AMB**, **Servicio integral de aseo · AMIU** o **Asesorías y consultorías · AMBC**) y se diligencia su lista de chequeo (formatos en `js/config/tech-visit.forms.js`).
- También se abre desde el histórico de citas de la ficha (*Llenar checklist* / *Checklist*) o con *Diligenciar visita técnica* en el panel **Visita técnica**.
- Control de plagas usa el formato **V2** (áreas y personal, servicios y plagas, productos, equipos e insumos, logística y viáticos con total de hotel automático).
- Ningún formato es cerrado: cada grupo de casillas tiene **Añadir opción**, cada sección **Añadir ítem**, las preguntas de una sola respuesta tienen **Otra**, y al final **Añadir checklist** crea una sección nueva con sus propios ítems.
- **Control de tiempos:** el formato está bloqueado hasta pulsar **Iniciar visita**, que registra la hora y la **ubicación** (GPS del navegador; si no se autoriza, se anota y la visita sigue). Un cronómetro muestra el tiempo en curso; **Guardar avance** deja la visita *en curso* para continuarla después.
- **Revisar y firmar:** muestra el resumen de todo lo seleccionado, el tiempo transcurrido y la ubicación; el cliente escribe su nombre y firma. **Finalizar visita** guarda la hora de fin y la duración, y la visita queda firmada (solo lectura).
- **PDF:** con la visita firmada se descarga el acta con membrete (datos, horas, duración, ubicación, todo lo diligenciado y las firmas), desde el módulo o con el botón *PDF* de la ficha.
- Lo diligenciado queda en la ficha del prospecto, aparece como referencia al crear la cotización (no sale en el PDF) y acompaña al registro cuando se convierte en cliente.

> Las facturas son pre-facturas o cuentas de cobro. La factura electrónica válida ante la DIAN se expide en el proveedor tecnológico autorizado. Los cálculos de nómina, impuestos y estados financieros son de apoyo y deben ser revisados por el contador público.

## Ejecutar en local
```bash
npm start        # http://localhost:3000 (conectado a Firebase real)
```

### Pruebas sin tocar los datos reales (emuladores)
```bash
npx firebase-tools emulators:start --only auth,firestore
npm start
# abrir http://localhost:3000/?emulador
```
Con `?emulador` la aplicación usa Auth (puerto 9099) y Firestore (puerto 8080) locales; la interfaz de los emuladores queda en http://127.0.0.1:4000.

## Arquitectura (MVC, JavaScript sin compilación)
```
js/config        configuración (rutas y roles, colores de técnicos, listas de chequeo) y Firebase
js/core          utilidades, eventos, nube, sesión (Auth), disponibilidad y colección base
js/data          datos de ejemplo
js/models        un modelo por entidad (usuarios, órdenes de servicio, contabilidad, configuración…)
js/services      reglas de negocio: CRM, asignación de visitas, acta de servicio, motor PDF
js/views         generan el HTML de cada módulo
js/controllers   acciones del usuario
js/app.js        arranque según el rol
firestore.rules  permisos por rol
```
