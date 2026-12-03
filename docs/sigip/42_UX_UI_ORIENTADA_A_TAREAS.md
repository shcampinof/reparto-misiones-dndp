# Primer incremento UX/UI orientado a tareas — SIGIP-DP

**Publicación posterior:** por autorización del usuario, esta base visual se publicó junto al [incremento de asistentes](43_ASISTENTES_DE_RADICACION_UX.md). El resto de este informe conserva la evidencia de su fase local inicial.

Fecha: 2 de diciembre de 2026. Implementación local para revisión; sin publicación ni despliegue. Decisión **D de presentación e interacción**, autorizada expresamente por la solicitud del usuario. Aplica al núcleo visual compartido de Investigación y Víctimas. No modifica reglas C/B/P, RACI, contratos, cuerpos enviados a API, validaciones, esquema, autenticación ni persistencia.

Se consultaron AGENTS.md y los documentos obligatorios 00–06, junto con los informes 35 y 41. La trazabilidad relevante es HU-04/12/15/27/31 y RN-COM-002/004/005/025/032/069: contexto de área, alcance por perfil, relación solicitud–ítems, textos claros y conteos diferenciados. Los estados y acciones conservan sus estrategias separadas por área. No hay migraciones ni dependencias nuevas.

## Diagnóstico previo a la edición

Inspección de componentes, estilos y pruebas existentes; ejecución real aislada y capturas de siete cuentas antes de cambiar presentación. La captura mencionada por la solicitud no estaba disponible como archivo de imagen; la evidencia verificable se obtuvo del navegador local.

| Problema observado                                                                                                                                | Consecuencia para la tarea                                                                          | Corrección aplicada                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La bandeja aparece después del formulario, catálogo y tableros: 2.109 px para el solicitante y 3.676 px para el PAG de Investigación en portátil. | Consultar trabajo exige varias pantallas de desplazamiento.                                         | Bandeja antes del contenido expandido; formularios y consultas se despliegan a petición.                                                                                          |
| Cabecera de 129 px con identidad y área repetidas; áreas no habilitadas presentadas como botones inactivos.                                       | Menos espacio útil y opciones que el perfil no puede abrir.                                         | Cabecera de 72 px en portátil; cambio de área exclusivamente entre áreas autorizadas.                                                                                             |
| Asistente de radicación abierto al ingresar.                                                                                                      | El solicitante pierde de vista correcciones y encargos cuando solo quiere consultar.                | «Nueva solicitud» visible, plegable, conservando el componente y su contenido.                                                                                                    |
| Indicadores, catálogo, supervisión y diagnóstico técnico ocupan la misma jerarquía.                                                               | El PAG debe atravesar el tablero para revisar; administración no llega directamente al diagnóstico. | Resumen y consultas desplegables; estado técnico abierto al entrar para administración.                                                                                           |
| Cada encargo repite estado y muestra recorrido/historial y datos secundarios antes de actuar.                                                     | Cuesta relacionar servicio, estado, responsable y siguiente paso; cada ítem consume mucha altura.   | Filas agrupadas por solicitud, estado textual, siguiente acción y hechos compactos; recorrido y actuaciones bajo un resumen. Descargas y controles operativos siguen disponibles. |
| Filtros altos; mensaje vacío genérico; el cambio de área recarga y reinicia contexto.                                                             | Búsquedas poco comprensibles y pérdida de filtros o texto en curso.                                 | Búsqueda directa, filtros adicionales plegables con valores activos resumidos, conteo de resultados, vacío explicativo y conservación del contexto.                               |

## Tareas observadas y distribución

| Perfil observado             | Tarea principal                                                                        | Presentación del incremento                                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Solicitante de Investigación | Radicar y consultar solicitudes, seguimiento y productos.                              | Acceso visible a nueva solicitud; bandeja y búsqueda inmediatas.                                                        |
| RJV de Víctimas              | Enviar a aprobación previa, corregir devoluciones y consultar F171 autorizado.         | Mismo acceso compacto, conservando devolución por ítem y descarga reservada.                                            |
| Investigador                 | Consultar asignaciones, registrar actuaciones, entregar y acreditar envío al defensor. | Estado, responsable y siguiente paso antes del historial; acciones originales.                                          |
| Perito financiero            | Atender el encargo aprobado y entregar F171 al RJV.                                    | Contexto aprobado por ítem visible; no se agrega aprobación final PAG.                                                  |
| PAG de Investigación         | Revisar informes y supervisar su ámbito.                                               | Bandejas visibles; supervisión, continuidad y exportación a una apertura.                                               |
| PAG de Víctimas              | Aprobar o devolver antes del reparto.                                                  | Bandeja antes del catálogo; requisitos y acciones de aprobación preservados.                                            |
| Administrador técnico        | Consultar estado técnico y mantenimiento autorizado.                                   | Estado técnico abierto al inicio; restablecimiento separado, con confirmación original. Sin acciones operativas nuevas. |

Se eligió una combinación de cabecera compacta por solicitud y filas de ítems, en lugar de una tabla plana que separara la solicitud de sus encargos. El estado agregado y los ítems cerrados siguen calculados sobre toda la solicitud autorizada, aunque un filtro muestre solo parte de sus ítems. Los conteos de solicitudes y encargos aparecen separados. No se introduce barra lateral, biblioteca ni menú global adicional.

## Conservación del contexto y accesibilidad

- La búsqueda, filtros, búsqueda del catálogo y bandeja seleccionada se conservan por área durante la sesión del portal. Cambiar de área ya no dispara una carga que desmonta el formulario.
- Los formularios autorizados permanecen montados al plegarse. Se conservan campos, paso, archivos seleccionados y la integración existente de borradores privados del servidor.
- Los encargos se ocultan mediante `hidden` al filtrar/cambiar bandeja y mantienen sus claves; los controles ocultos quedan fuera del recorrido de teclado. El texto de una actuación sin enviar se conserva al consultar otra bandeja.
- Filtros adicionales con etiquetas, resumen de valores activos y limpieza explícita; resultados vacíos distinguen ausencia de encargos de ausencia de coincidencias.
- Enlace para saltar a bandeja, foco visible, controles nativos desplegables y conteo con anuncio de estado. El salto conserva la ruta del portal, incluido HashRouter.
- La carga tiene estado accesible y un fallo inicial permite reintentar. Confirmaciones de radicación, errores de operación, requisitos documentales y reserva F171 permanecen en los recorridos existentes.

Los filtros del portal no se prometen persistentes después de recargar o cerrar sesión. La persistencia de borradores sigue a cargo del mecanismo existente; este incremento no agrega almacenamiento local de expedientes.

## Evidencia comparable

[Galería de 42 capturas y condiciones de reproducción](../ux/incremento-1/README.md). Son 21 pares antes/después: siete perfiles a 1440 × 900, 1366 × 768 y 390 × 844. Ningún par requiere captura de página completa.

Las mediciones no son tiempos de ejecución ni una prueba con usuarios institucionales. Indican cuánto desplazamiento se necesita para alcanzar la tarea y qué información queda disponible en el viewport inicial. Para administración se prioriza intencionalmente el diagnóstico, por lo que la bandeja queda después de él.

| Perfil · portátil 1366 × 768 | Bandeja antes | Bandeja después | Primer ítem antes | Primer ítem después |
| ---------------------------- | ------------: | --------------: | ----------------: | ------------------: |
| Solicitante de Investigación |       2109 px |          289 px |           2629 px |              677 px |
| Investigador                 |        510 px |          232 px |           1031 px |              620 px |
| PAG de Investigación         |       3676 px |          232 px |           4197 px |              620 px |
| RJV de Víctimas              |        961 px |          289 px |           1501 px |              717 px |
| Perito financiero            |        510 px |          232 px |            976 px |              586 px |
| PAG de Víctimas              |        510 px |          232 px |           1050 px |              660 px |

Cabecera en portátil: **129 → 72 px**. En los seis perfiles operativos, título de bandeja, etapas y búsqueda quedan en el viewport inicial. «Nueva solicitud» está a 169 px para el solicitante; los accesos a supervisión y «Por revisar» del PAG quedan visibles sin atravesar su tablero. El estado técnico de administración comienza a 187 px, abierto, y distribuye sus datos en cuatro columnas de escritorio.

Desbordamientos horizontales en la inspección posterior: **0/21**. Errores JavaScript capturados: **0**.

## Archivos del incremento

- `frontend/src/pages/PortalPage.jsx`: estructura, cabecera, acceso a radicación/consultas, bandeja, contexto por área y resumen de encargos.
- `frontend/src/components/RequestFilters.jsx`: búsqueda, filtros desplegables y resumen de valores activos.
- `frontend/src/components/MaintenancePanel.jsx`: apertura inicial para administración y distribución del resumen técnico.
- `frontend/src/styles.css`: ajustes de las reglas existentes y estilos comunes de desplegables, filas, controles y adaptación responsive.
- `frontend/playwright.config.js`: puertos de prueba 4019/5179, entorno sintético explícito y trazas en un directorio temporal propio. Evita usar el puerto 4000 del servicio activo y las colisiones con otras suites.
- `frontend/playwright.http.config.js`: entorno sintético explícito y posibilidad de servir una compilación temporal mediante `SIGIP_BROWSER_STATIC_DIR`.
- `frontend/test/browser/flows.spec.js`, `functional.spec.js`, `frontend/test/http/profiles.spec.js`: aperturas explícitas de las secciones que ahora inician plegadas y consultas de filas visibles. Se conservan las comprobaciones funcionales originales.
- `frontend/test/browser/ux.spec.js`: 15 casos nuevos de usabilidad, conservación, accesibilidad y volumen.
- `frontend/test/ux/capture.js`, `docs/ux/incremento-1/`: ejecutor, capturas y mediciones comparables.
- Este informe y enlace en `docs/sigip/00_LEEME.md`.

El repositorio contiene otros cambios previos y simultáneos de Oracle, identidad y despliegue. No se atribuyen a este incremento. El selector de perfiles autorizados existente se mantiene en la cabecera; no se cambia su contrato de autenticación.

## Verificación

| Comprobación                                                                                          | Resultado                                                                                                 |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                                                                        | Correcto.                                                                                                 |
| `npm run format:check`                                                                                | Correcto en todo el frontend.                                                                             |
| `npm run build -- --outDir /tmp/sigip-ux-build --emptyOutDir`                                         | Correcto; salida temporal para revisión. Advertencia de tamaño del paquete JavaScript.                    |
| `npm run test:browser`                                                                                | **38/38**: 23 recorridos existentes y 15 casos nuevos de UX.                                              |
| `npx playwright test --config=playwright.functional.config.js`                                        | **11/11**, con persistencia de prueba: borradores, documentos/versiones, permisos y flujos diferenciados. |
| `SIGIP_BROWSER_STATIC_DIR=/tmp/sigip-ux-build npx playwright test --config=playwright.http.config.js` | **9/9**, sobre la compilación temporal y origen HTTP no seguro.                                           |
| `node test/ux/capture.js http://127.0.0.1:5178 despues`                                               | **21/21** capturas finales; cero errores JavaScript y cero desbordamientos.                               |
| `git diff --check`                                                                                    | Correcto.                                                                                                 |

Total: **58/58 pruebas de navegador** en las suites indicadas. Se verificaron filtros de búsqueda, regional, servicio, responsable, estado y vencimiento; limpieza, vacío, 0/1/40 solicitudes, dos ítems por solicitud, texto extenso, conservación de campos/archivo y texto de actuación, filtros por área y búsqueda del catálogo, teclado y foco. Los recorridos existentes verifican confirmaciones, rechazo de operaciones, aprobación diferenciada y reserva del F171.

Al ajustar las pruebas se mantuvieron las aserciones de autorización, documentos, estados y foco. Además de abrir las secciones ahora plegadas, se espera la disponibilidad del perfil y la carga documental antes de comprobar su ciclo de teclado; no se elimina la comprobación de Tab/Mayús+Tab. Las trazas se aislaron para evitar colisiones con otros trabajos del repositorio.

La comprobación de solo lectura del servicio vigente respondió `oracle-transactional`. Este incremento no se publicó. Los servidores de inspección propios se detuvieron al terminar.

Solo se utilizaron fixtures en memoria y la base SQLite temporal de la suite funcional existente, bajo `NODE_ENV=test`. Oracle continúa siendo el único motor del aplicativo activo. No se ejecutaron migraciones, operaciones de dominio contra Oracle ni la batería Oracle completa: el incremento es de presentación. No se modificó configuración privada ni se reinició el servicio publicado.

## Límites y siguiente incremento

La evidencia usa cuentas sintéticas y reglas provisionales, sin ratificar reglas institucionales. No valida SSO, integraciones externas, lector de pantalla, otros navegadores ni rendimiento productivo. El volumen comprobado de presentación es de 40 solicitudes con dos ítems; no se introduce paginación ni virtualización. La compilación actual incluye una advertencia de tamaño del paquete JavaScript; resolver la carga diferida exige un incremento propio.

Siguiente incremento sugerido: validar estas tareas con solicitantes, ejecutores y PAG de ambas áreas; después revisar la entrada y salida del detalle y la legibilidad de encargos en ejecución. Los asistentes y diálogos completos quedan para ese trabajo posterior, conservando requisitos y borradores.
