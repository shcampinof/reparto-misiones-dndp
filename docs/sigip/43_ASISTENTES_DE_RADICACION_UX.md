# Asistentes de radicación: captura, revisión y recuperación

2 de diciembre de 2026. Incremento de presentación e interacción solicitado por el usuario, con autorización posterior explícita para commit, push y despliegue. Se conserva el criterio del [incremento anterior](42_UX_UI_ORIENTADA_A_TAREAS.md), cuya base visual queda en un commit separado. El trabajo se aísla en la rama `codex/ux-radicacion` para conservar los cambios de Oracle, SSO y operaciones presentes en el árbol original.

Decisión **D de UX** sobre los asistentes compartidos: HU-11/14/18/19, RN-COM-010/015/016/022/032, RN-INV-001/006 y RN-VIC-001/005/020/021. No cambia requisitos, obligatoriedad institucional, reglas pendientes C/B/P, permisos, validaciones de servidor, documentos/versiones, contratos API, autenticación ni esquema. No hay migraciones ni nuevas dependencias. Oracle sigue como motor del servicio activo; las pruebas de escritura se ejecutan únicamente sobre fixtures aislados.

## Diagnóstico previo

Se ejecutó el código del incremento anterior en puertos aislados y se capturaron los cinco pasos de ambas áreas, el fallo de envío y los tres pasos de corrección de Víctimas. Se conservaron los payloads observados antes de editar.

| Fricción                                                                       | Consecuencia                                                                            | Cambio aplicado                                                                                                                                                              |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pasos sin instrucción contextual y progreso que solo informa.                  | No orienta sobre qué completar ni permite volver rápidamente.                           | Título e instrucción del paso, foco al navegar y retorno directo a pasos previos.                                                                                            |
| Bloques extensos de personas sin grupos claros.                                | Se mezclan identificación, hechos, contacto y anexos financieros.                       | Grupos explícitos y datos financieros desplegables; todo valor se conserva al plegar o volver.                                                                               |
| PDF, enlace y referencia simultáneos para un mismo soporte.                    | No queda claro cuál documento se enviará; la escritura progresiva de URL se interrumpe. | Opciones explícitas, soporte actual visible y URL editable desde el primer carácter. Cambiar opción no elimina el soporte; ingresar otro lo reemplaza con el mismo contrato. |
| Confirmación basada en conteos.                                                | Para revisar el identificador, personas o documentos hay que retroceder.                | Resumen con identificador, proceso, personas, servicios/cobertura y soportes; detalles del caso consultables y enlaces para revisar.                                         |
| Error fuera del asistente y guardado oculto en un panel plegado.               | Cuesta encontrar qué corregir y saber si el contenido se conservó.                      | Errores locales con foco, validación HTML en español con enlaces al campo y estado de borrador visible.                                                                      |
| Borrador sin servicios bloquea incluso el primer paso.                         | El usuario no puede llegar al selector para corregirlo.                                 | Se permite recorrer la captura hasta Servicios; seleccionar al menos uno sigue siendo necesario para avanzar y enviar.                                                       |
| Cerrar corrección anuncia pérdida aunque el estado del componente se conserva. | Interrumpe la consulta con una confirmación engañosa.                                   | Cerrar/reabrir conserva el contenido de la pantalla y devuelve el foco al botón de apertura. Se aclara que recargar descarta esa corrección aún no reenviada.                |

## Comportamiento y límites

- Se mantienen los cinco pasos y todos los campos de ambas áreas. Los campos condicionales conservan sus valores cuando cambia la opción; no se eliminan datos del payload para simplificar la pantalla.
- En Investigación se conserva SPOA textual, ceros iniciales, alternativa de identificador, varias especialidades, coberturas independientes, prioridad, enfoque diferencial y reparto por ítem al radicar.
- En Víctimas se conservan ley/programa, F163, personas directas/indirectas, núcleos, contactos, datos de hechos y anexos financieros, servicios y aprobación previa PAG. No se incorpora aprobación final a la entrega ordinaria del perito.
- El F163 mantiene su tipo bloqueado y su comprobación existente. El archivo conserva nombre, MIME, contenido y referencia. Una selección inválida no reemplaza el soporte anterior. Mientras se lee el PDF, se informa y se bloquea el avance.
- Las restricciones HTML existentes se presentan en español sin agregar nuevos campos obligatorios. Si un valor inválido está en un apartado plegado, el enlace de error abre el apartado y lleva el foco al control.
- Los errores de envío conservan contenido y permiten reintentar con el mismo identificador si no se modifica la información. Volver a revisar y reconfirmar no crea por sí solo otra identidad de envío.
- La corrección conserva su resumen de diferencias, observación PAG, documentos anteriores, resumen obligatorio y transición de reenvío original. El foco queda dentro del diálogo y se restituye al cerrarlo.
- El guardado privado existente del servidor continúa sin cambios de contrato. Se hacen visibles estado y error; el botón de guardado permite reintentar. La corrección devuelta continúa siendo estado de pantalla hasta reenviarse: no se agrega persistencia nueva ni almacenamiento local de información sensible.
- Si la radicación ya se confirmó y falla después el refresco de la bandeja, se conserva el comprobante de éxito y se avisa del fallo de consulta; no se presenta la operación persistida como un envío fallido.

## Estructura y responsive

El asistente utiliza el ancho disponible y agrupa los controles en dos columnas de escritorio y una en móvil. El progreso muestra nombres en escritorio y conserva las etiquetas accesibles en móvil, donde el título completo identifica el paso. Los controles de navegación permanecen disponibles al desplazarse por pasos largos. La corrección reutiliza las mismas reglas de etiquetas, campos, grupos y errores.

La tarea «revisar el proceso desde Confirmación y regresar al resumen» pasa de **seis pulsaciones de navegación a dos**. El resumen final ocupa más espacio porque ahora muestra los datos y soportes que se enviarán. No se eliminan requisitos para acortar artificialmente el formulario.

Se comprobaron 360×800, 390×844, 768×1024, 1366×768 y 1920×1080; las capturas comparables utilizan 1440×900, 1366×768 y 390×844.

[Galería antes/después y mediciones](../ux/radicacion/README.md): 45 pares, incluidos fallos y corrección, sin desbordamiento horizontal ni errores JavaScript en la captura final. Son datos ficticios del mismo fixture inicial, perfil, paso y viewport. Las capturas de revisión usan altura de pantalla habitual; no son solo páginas completas.

## Archivos

- `frontend/src/components/IntakeWizard.jsx`: orientación, errores con foco y validación de las restricciones HTML existentes.
- `frontend/src/pages/PortalPage.jsx`: asistentes, navegación, resumen, soportes, confirmación y corrección/reenvío. El único ajuste transversal es dirigir el fallo de una operación al asistente que la inició y distinguirlo del fallo de refresco posterior a una confirmación.
- `frontend/src/components/DraftPanel.jsx`: estado y recuperación de fallos del borrador visibles.
- `frontend/src/components/VictimsFormatFields.jsx`: grupos de captura y campos condicionales sin eliminación de información.
- `frontend/src/styles.css`: reglas comunes de los asistentes, grupos y comportamiento responsive, sin reorganizar la pantalla principal.
- `frontend/test/browser/intake.spec.js`, `frontend/test/fixtures/intake-payloads.json`: doce casos nuevos y payloads de caracterización obtenidos antes del cambio.
- `frontend/test/browser/flows.spec.js`: selección explícita del modo SharePoint y comprobación de conservación al cerrar/reabrir la corrección, sustituyendo la expectativa del aviso de pérdida que se retiró intencionalmente.
- `frontend/test/ux/capture-intake.js`, `docs/ux/radicacion/`: reproducción y evidencia comparativa.

## Validación

- Suite principal: **50/50** (23 recorridos, 15 comprobaciones del primer incremento y 12 del asistente).
- Suite funcional persistente: **11/11**, incluidos borradores tras recargar, PDF/versiones, corrección y reenvío, permisos y diferencias de flujo.
- Suite HTTP sobre la compilación: **9/9**.
- Prueba focal adicional de error en datos financieros plegados: correcta; el enlace abre el apartado, enfoca el campo y conserva el resto.
- `npm run lint`, `npm run format:check` y compilación Vite: correctos. Compilación aislada fuera de la carpeta servida, con las dependencias existentes.
- La captura final compara ambos payloads completos con `frontend/test/fixtures/intake-payloads.json`, excluyendo únicamente el identificador aleatorio de envío de la comparación entre implementaciones. La prueba de reintento sí compara ese identificador.
- Pruebas de escritura: memoria y SQLite temporal de las suites existentes bajo `NODE_ENV=test`. Ninguna radicación, devolución o carga de documentos de prueba se ejecuta contra Oracle activo.

Total: **70/70 casos de navegador**, más la comprobación focal y la captura comparativa. No se eliminaron aserciones de permisos, datos, documentos, estados ni versiones para acomodar el diseño.

## Publicación y seguimiento

El despliegue autorizado se limita a la compilación del frontend de esta rama sobre el servicio privado existente. Se prepara un release inmutable identificado por commit, se conservan los recursos de la versión anterior y se cambia la carpeta servida de forma reversible. No se activa SSO, no se reinicia la API y no se ejecutan migraciones.

El frontend del commit `91f618e9e716e96d7568f1752afcda9e3be84488` quedó desplegado en [el servicio privado](http://172.31.76.190). La verificación posterior comprobó cinco perfiles en diez combinaciones de viewport: cero errores JavaScript, cero desbordamientos y cero escrituras de dominio. La API conservó su proceso y `oracle-transactional`. [Registro de publicación y hashes](../ux/radicacion/publicacion.json). El push requiere una credencial de GitHub disponible; una falta de autenticación se informa por separado del estado del despliegue.

Pendientes: validación de tareas con usuarios institucionales, otras combinaciones de navegador/lector de pantalla y ratificación funcional de reglas provisionales. Los asistentes mantienen las mismas reglas y capacidades del sistema; esta mejora visual no las ratifica. La pantalla principal conserva la estructura del incremento anterior.
