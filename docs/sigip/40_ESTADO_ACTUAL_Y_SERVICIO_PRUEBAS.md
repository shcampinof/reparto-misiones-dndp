# Estado histórico del servicio de pruebas SIGIP-DP

El entorno activo usa **Oracle 003** y publica la bandeja unificada AAJ-PXX en el [portal de pruebas](http://172.31.76.190/). Para validar la versión vigente, consulte la [guía de pruebas funcionales](44_PRUEBAS_FUNCIONALES_AAJ_PXX.md) y la [bitácora](41_CONSOLIDACION_MVP.md). La [nota de migración a Oracle](41_ORACLE_UNICO_MOTOR_DEL_APLICATIVO.md) describe el corte del 2 de diciembre de 2026.

Los apartados siguientes documentan el entorno SQLite de noviembre de 2026.

Fecha de comprobación: **11 de noviembre de 2026**. Alcance: inventario, compilación y operación del entorno existente. No se implementaron reglas, endpoints ni migraciones nuevas. Fuente funcional desplegada: `699b36e`, rama `codex/oracle-linux-development` en el servidor Linux.

## 1. Versión activa al 11 de noviembre de 2026

Hay dos líneas de trabajo que deben distinguirse:

1. **Aplicación integrada de pruebas:** interfaz React, API Express y persistencia SQLite. Permite recorrer Investigación y Víctimas con identidades y datos sintéticos, conservar operaciones y reiniciar el proceso sin perderlas. Es la versión publicada para estas pruebas.
2. **Núcleo relacional Oracle:** incrementos 001 y 002 aplicados en desarrollo y repositorios internos de casos, solicitudes e ítems probados contra Oracle. Todavía no alimentan los formularios ni los flujos completos de la API activa.

Conectar Oracle y validar una escritura interna no equivale a haber migrado el aplicativo completo. La pantalla de hoy no escribe en USRADMINBD. Tampoco la existencia de un control en la interfaz acredita aceptación institucional de su regla.

El diagnóstico inicial de las guías 00/01 —API en memoria y reparto simulado— describe el prototipo original. Los incrementos posteriores incorporaron persistencia SQLite, autorización y operaciones en servidor. Las guías 30, 33 y 36–39 describen esa evolución; las decisiones funcionales P conservan su estado pendiente.

## 2. Módulos y capacidades al 11 de noviembre de 2026

"Disponible" significa disponible en el entorno de pruebas SQLite; no significa certificado para producción ni implementado de extremo a extremo sobre Oracle.

| Módulo/capacidad           | Qué permite probar hoy                                                                                                                                              | Límite actual                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Identidad y autorización   | Selección de perfiles sintéticos, sesión JWT, permisos por capacidad, área y alcance; rechazo de operaciones y consultas no autorizadas                             | Sin SSO institucional. Los perfiles de demostración no son cuentas para un piloto institucional                               |
| Casos, solicitudes e ítems | Formularios de ambas áreas, solicitudes multiítem y seguimiento independiente; SQLite persistente                                                                   | El nuevo contrato relacional Oracle es interno y más reducido que los formularios completos                                   |
| Investigación              | Solicitar misiones, repartir por ítem en servidor, iniciar, registrar avances/problemas, entregar informe, devolver o aprobar entrega y registrar envío al defensor | Reglas y parámetros provisionales sujetos a ratificación; no asumir que todas las operaciones excepcionales están habilitadas |
| Víctimas                   | Solicitudes de peritaje, datos de personas y formatos, devolución/corrección, aprobación PAG previa al reparto, ejecución, F171 e improcedencia con soporte         | La entrega ordinaria no adquiere aprobación final PAG. No se duplica el proceso general de representación de IRIS             |
| Continuaciones y términos  | Recorridos de continuación de Víctimas y prórrogas/remisión de Investigación documentados en el incremento 30; calendario y políticas versionadas                   | Son decisiones D provisionales para pruebas, no ratificación de cifras, plazos o autoridades institucionales                  |
| Motor de reparto           | Estrategias separadas para Investigación y Víctimas, evaluación de elegibilidad, exclusiones, métricas y desempate; explicación conservada                          | Sin integración del reparto completo con el nuevo repositorio relacional Oracle; no se ofrece selección libre de ejecutor     |
| Catálogos y parámetros     | Consulta y gestión de servicios con borrador, revisión, publicación/retiro, versiones y vigencia según permisos                                                     | El catálogo técnico Oracle del incremento 002 no constituye un portafolio institucional aprobado                              |
| Borradores y documentos    | Borradores privados recuperables, PDF, soportes por ítem, versiones, integridad, reintentos y descargas autorizadas; constancias imprimibles                        | Bytes almacenados en SQLite como base64; sin SharePoint conectado ni antivirus activo                                         |
| Bandejas y seguimiento     | Pendientes, en ejecución, por revisar y cerrados; filtros combinados, detalle y contexto por perfil                                                                 | La visibilidad depende de los permisos del perfil; no todos los usuarios ven los mismos ítems                                 |
| Reportes y supervisión     | Indicadores/contexto por rol, control de Investigación y exportación XLSX autorizada                                                                                | No representa aún todo el reporting institucional ni un modelo analítico Oracle terminado                                     |
| Auditoría y notificaciones | Historial de acciones, versiones y outbox; avisos personales y diagnóstico técnico                                                                                  | El proveedor de correo no está configurado: no se debe interpretar un aviso local como un correo enviado                      |
| Administración técnica     | Estado de persistencia, copias SQLite, notificaciones y política de archivos                                                                                        | No reemplaza la administración de Oracle ni otorga acceso indiscriminado a documentos reservados                              |
| Integraciones              | Frontera arquitectónica prevista para identidad, IRIS, SharePoint y correo                                                                                          | `integrations/index.js` continúa como `boundary-only`; esos adaptadores institucionales no están conectados                   |

Los contratos generales de novedad, excepción manual, reasignación y transferencia conservan bloqueos por decisiones pendientes. No deben confundirse con rutas específicas que sí se habilitaron bajo políticas provisionales. Brigadas/acopios y carga masiva institucional completa no se declaran entregados por este despliegue.

## 3. Arquitectura y organización real

Es un monolito con frontend React 18/Vite 5, API Express 4 y Node 24.22.2. Express sirve tanto `/api` como el frontend compilado; no se mantiene un servidor Vite de desarrollo para el acceso del equipo.

Las fronteras previstas son `core`, `investigacion`, `victimas`, `assignment`, `reporting` e `integrations`. La separación aún es parcial: gran parte de la aplicación integrada está concentrada en `backend/src/modules/demo/service.js` y `frontend/src/pages/PortalPage.jsx`. Algunos índices de módulos sólo describen su frontera. No hay seis servicios independientes ni se declara terminada la modularización.

Rutas útiles para orientarse:

- `backend/src/app/create-app.js`: composición de la API, persistencia, routers y archivos estáticos.
- `backend/src/modules/demo/router.js`: operaciones integradas de Investigación, Víctimas, catálogo y reportes.
- `backend/src/modules/core/auth/`: identidad de prueba, autorización y proyección de información.
- `backend/src/modules/core/workspace/`: borradores, documentos, constancias y mantenimiento.
- `backend/src/modules/assignment/strategies/`: estrategias de reparto por área.
- `backend/src/infrastructure/persistence/sqlite-repository.js`: persistencia activa; migraciones SQLite 1–3.
- `backend/src/infrastructure/persistence/oracle/relational/`: repositorios internos Oracle de casos y solicitudes.
- `frontend/src/pages/PortalPage.jsx` y `frontend/src/components/`: portal y componentes funcionales.

## 4. Oracle: qué se hizo y qué falta

Según las evidencias de [38](38_EVOLUCION_NUCLEO_ORACLE.md) y [39](39_PERSISTENCIA_SOLICITUDES_ITEMS_ORACLE.md), Oracle 19.23, esquema de desarrollo USRADMINBD, recibió:

- **001:** CASOS, ITEMS_SOLICITUD y EVOLUCIONES_NUCLEO, con expansión compatible de SOLICITUDES.
- **002:** SERVICIOS, SERVICIO_VERSIONES, CONSECUTIVOS_SOL, ENVIOS_SOL y REGISTRO_PERSISTENCIA; integridad de la unidad caso → solicitud → ítems.
- Pruebas reales de persistencia, reutilización de casos, concurrencia, idempotencia, consecutivos, separación por área, rollback y devolución de conexiones.

El último cierre documentado dejó 36 tablas, 13 casos técnicos, 9 solicitudes, 18 ítems, 9 envíos, 9 trazas y cero reservas huérfanas; los 204 funcionarios originales se conservaron. Son cifras históricas de la validación 002, **no una consulta nueva ejecutada durante este despliegue**.

Siguen pendientes la conexión de los casos de uso y endpoints al modelo relacional, formularios completos, versiones sometidas/aprobadas, personas, documentos, asignaciones, calendarios, outbox y autenticación institucional sobre ese modelo. El adaptador anterior basado en tablas `SIGIP_*` es otra línea y no queda validado por las pruebas de los repositorios relacionales.

No ejecutar `activate-oracle.sh`, `oracle:migrate` ni `oracle:init` como forma de cambiar este servicio a la nueva persistencia relacional: no realizan esa integración. Los SQL 001/002 ya aplicados se conservan congelados.

Hashes contrastados de nuevo con los archivos, sin conectar ni escribir en Oracle:

```text
001 c1ed4a5216e22bdc1c339b71199efc270bc13c9a0aa0b29e657db016e12dc576
002 48dc313429556f69f8c3d5168f4f559b2104b07db9c092bc67c05e052ed3e981
```

El respaldo Oracle continúa diferido por decisión expresa del usuario. Los inventarios de metadatos no son respaldos. Esta decisión no elimina las copias SQLite ya configuradas y funcionando.

## 5. Accesos y funcionamiento continuo

| Acceso                           | Dirección                                         | Condición                                                                                         |
| -------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Equipo por red institucional/VPN | <http://172.31.76.190>                            | Tener ruta y permiso de red hacia el servidor; comprobado desde el PC del usuario conectado a VPN |
| PC del usuario por túnel SSH     | <http://localhost:4000> o <http://127.0.0.1:4000> | Túnel SSH activo en el PC; comprobados ambos nombres                                              |
| Backend dentro del servidor      | `http://127.0.0.1:4000`                           | Sólo loopback; Nginx reenvía hacia este puerto                                                    |

El proceso lo gestiona **systemd**, que cumple aquí el objetivo de mantenerlo activo. `sigip-dp.service` es un servicio del usuario RMTDEV, con `Restart=on-failure`, habilitado y con `Linger=yes`. Nginx es servicio del sistema, activo y habilitado. No se agregó PM2 ni una segunda instancia del backend.

Cerrar VS Code o desconectar SSH no detiene el servicio Linux. El túnel local sí depende del proceso SSH del PC; su cierre no afecta el acceso por VPN. El arranque está configurado para el reinicio del servidor, pero no se reinició la máquina para ensayarlo.

La URL de VPN usa HTTP en esta fase con identidades/datos sintéticos. DNS, certificado HTTPS y SSO institucional siguen sin configurar. No se ha solicitado ni publicado una dirección de Internet. La conectividad desde otros equipos debe confirmarse desde sus VPN: la prueba desde este PC no acredita todas las reglas de la red institucional.

Para reabrir el túnel si deja de responder localhost, ejecutar en PowerShell y mantener esa terminal abierta:

```powershell
ssh -i "$env:USERPROFILE\.ssh\sigip_dev_ed25519" -o IdentitiesOnly=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -N -L 127.0.0.1:4000:127.0.0.1:4000 RMTDEV@172.31.76.190
```

La autorización de esta clave auxiliar vence el 25-nov-2026; su vencimiento no detiene el aplicativo ni Nginx. El acceso SSH habitual de VS Code es independiente.

## 6. Operación desde la terminal Linux

```bash
# Estado, arranque automatico y logs del aplicativo
systemctl --user status sigip-dp --no-pager
systemctl --user is-enabled sigip-dp
loginctl show-user RMTDEV -p Linger
journalctl --user -u sigip-dp -n 100 --no-pager

# Reiniciar despues de un cambio operativo intencional
systemctl --user restart sigip-dp

# Comprobar backend y acceso publicado
curl -fsS http://127.0.0.1:4000/api/ready
curl -fsS http://172.31.76.190/api/health
systemctl status nginx --no-pager

# Detener el aplicativo cuando se requiera
systemctl --user stop sigip-dp
# Volver a iniciarlo
systemctl --user start sigip-dp
```

Configuración y archivos operativos:

- Repositorio: `/home/RMTDEV/reparto-misiones-dndp`.
- Configuración activa: `.env` en la raíz, permisos 600. Se añadieron el origen HTTP de VPN y `SERVICE_VERSION=699b36e-pruebas-sqlite`; se conservó SQLite.
- Credenciales Oracle: `.env.oracle`, privado e inactivo para este servicio. No copiar su contenido a documentos o al chat.
- Unidad: `/home/RMTDEV/.config/systemd/user/sigip-dp.service`.
- Proxy: `/etc/nginx/conf.d/sigip-dp-test.conf`.
- Instalador revisable: `deploy/linux/install-test-proxy.sh`; plantilla: `deploy/linux/nginx-test.conf`.
- Evidencia privada de configuración y huellas de datos: `~/.local/state/sigip-test-deployment/`; `latest-path.txt` indica la comprobación más reciente.
- Evidencia del instalador: `/var/backups/sigip-dp/test-proxy-<UTC>/`. Es respaldo de configuración operativa, no de Oracle.

El instalador, ejecutado por el usuario con sudo, instaló Nginx, validó su configuración, habilitó `httpd_can_network_connect` para que el proxy funcione con SELinux, y agregó una regla HTTP destinada a 172.31.76.190 en la zona de `ens3`. No se desactivó SELinux ni firewalld. El paquete Nginx conserva además su servidor predeterminado; SIGIP tiene un bloque propio para la IP privada.

Para revertir la publicación, detener Nginx si este servidor sigue dedicado a este entorno, retirar únicamente su regla de firewall y su archivo de configuración, y revisar la evidencia anterior antes de restaurar el booleano SELinux. No desactivar el firewall ni borrar otras configuraciones. Para revertir CORS/etiqueta de versión, restaurar la copia privada `env.before` correspondiente y reiniciar el servicio. No es una operación sobre los datos.

## 7. Validación realizada en esta entrega

- `npm run build` del frontend: correcto en el código actual del servidor.
- Reinicio systemd: correcto; servicio activo, habilitado y linger confirmado.
- Nginx activo/habilitado; comunicación con backend comprobada y SELinux en la configuración requerida.
- Desde Windows por VPN **y** túnel: HTML, JS/CSS, versión, readiness SQLite, perfiles, inicio de sesión y lectura autenticada de bootstrap correctos.
- Acceso anónimo a bootstrap: 401. Origen CORS ajeno: 403. Los tres orígenes publicados aceptan sus solicitudes.
- Tras el reinicio con los nuevos parámetros, conteos **y SHA-256** de solicitudes, borradores, operaciones, auditoría y outbox idénticos: 11 solicitudes, 1 borrador, 1 operación, 2 registros de auditoría y 14 notificaciones. Migraciones SQLite 1, 2 y 3.
- Mantenimiento: copias SQLite configuradas, última copia correcta, sin fallo registrado; 14 notificaciones en `PENDIENTE_CONFIGURACION`; escáner no configurado; políticas `PROVISIONALES`.
- No se repitió la regresión completa ni las pruebas Oracle reales por tratarse de publicación operativa. El último cierre de código documentó 125 aprobadas y 3 omitidas por flags; la prueba Oracle de solicitudes pasó por separado.
- No se ejecutó DDL/DML Oracle, no se aplicaron migraciones nuevas ni se crearon solicitudes funcionales para esta verificación. No se eliminaron archivos Windows.

## 8. Recorrido recomendado para pruebas funcionales

Usar sólo información ficticia. Los perfiles se eligen en el acceso de presentación; no es necesario distribuir credenciales Oracle al equipo.

1. **Investigación / defensor:** revisar catálogo y requisitos, guardar/recuperar borrador, crear solicitud de prueba con varios ítems y observar sus asignaciones independientes.
2. **Investigador asignado:** consultar su bandeja, iniciar, registrar actuación/soporte y entregar informe. Intentar una consulta a un ítem ajeno para comprobar permisos.
3. **PAG Investigación:** devolver una entrega con motivo, revisar una nueva versión y aprobar; comprobar registro de envío y cierre según el flujo.
4. **Víctimas / RJV:** crear solicitud ficticia con datos de personas; PAG devuelve un ítem, RJV corrige/reenvía y PAG aprueba antes del reparto.
5. **Perito asignado:** iniciar, registrar avances y entregar F171. Comprobar conservación de versiones y ausencia de aprobación final ordinaria heredada de Investigación.
6. **Administración:** revisar mantenimiento, notificaciones pendientes y copias; consultar/exportar únicamente con el alcance autorizado del perfil.

Registrar cada hallazgo con área, perfil, consecutivo/ítem ficticio, pasos, resultado esperado, resultado obtenido y evidencia sin datos sensibles. No reinicializar SQLite ni borrar los fixtures Oracle para "limpiar" las pruebas. Las operaciones nuevas quedarán persistidas y serán compartidas por quienes usen este entorno.

## 9. Qué hacer después de esta pausa

Primero realizar la revisión funcional y consolidar observaciones. Decidir explícitamente qué se acepta, qué se corrige y qué reglas P se ratifican. Sólo entonces retomar el desarrollo para conectar casos de uso completos a Oracle, manteniendo las estrategias y aprobaciones separadas de Investigación/Víctimas.

Referencias técnicas utilizadas para el proxy: [documentación oficial de Nginx](https://nginx.org/en/docs/http/ngx_http_proxy_module.html). El estado particular del servidor se sustenta en las comprobaciones de esta entrega y en las guías del repositorio, no en esa documentación general.
