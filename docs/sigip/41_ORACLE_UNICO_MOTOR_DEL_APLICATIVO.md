# Oracle como único motor del aplicativo

Fecha: **2 de diciembre de 2026**. Estado: **aplicado y activo en el servidor de desarrollo**.

El usuario solicitó usar únicamente Oracle. La API publicada utiliza ahora el núcleo relacional de USRADMINBD y la evolución 003. SQLite dejó de ser una persistencia operativa. La dirección de acceso sigue siendo <http://172.31.76.190>; Nginx y el servicio de usuario `sigip-dp` conservan su función.

Este documento sustituye la descripción de persistencia activa del [informe 40](40_ESTADO_ACTUAL_Y_SERVICIO_PRUEBAS.md). Sus resultados anteriores quedan como evidencia histórica.

## Alcance y fundamento

Decisión **D**, `DEC-INFRA-ORACLE-UNICO-20261202`, autorizada por el usuario para el núcleo común de ambas áreas. Se mantienen RN-ALC-004/005/006/007 y RN-COM-011/015/016/021/022/031/050/060–064: granularidad por ítem, transacciones, historial, documentos y outbox. Investigación mantiene revisión de entrega; Víctimas mantiene aprobación previa y cierre ordinario directo del F171.

No se aprobaron cifras, autoridades, plazos o reglas P. Continúan las identidades sintéticas y las políticas provisionales del entorno. La migración no conecta Entra ID/SSO, IRIS, SharePoint, correo ni antivirus.

## Persistencia efectiva

- `CASOS`, `SOLICITUDES` e `ITEMS_SOLICITUD` son las mismas tablas de los incrementos 001/002. Se conservan sus PK numéricas, claves públicas y relaciones compuestas por área. La API conserva sus consecutivos e identificadores existentes.
- La evolución 003 agrega columnas de extensión `APP_*` a solicitudes e ítems y **17 tablas**: control; usuarios/perfiles sintéticos; ejecutores de pruebas; catálogos; parámetros; calendarios; versiones de solicitud; asignaciones; transiciones; personas por versión; documentos y versiones; borradores; outbox; auditoría; auxiliares técnicos.
- Las FKs de las tablas nuevas referencian las claves públicas del núcleo existente. No se crearon otras tablas de casos, solicitudes o ítems, ni tablas del adaptador antiguo `SIGIP_*`.
- Los formularios completos, estados por ítem, personas, correcciones, versiones aprobadas, explicación de reparto, productos, soportes y borradores se reconstruyen desde Oracle. Los CLOB JSON almacenan fragmentos por entidad; no se conserva una fila con el agregado completo de SQLite. Los bytes PDF siguen como base64 dentro de sus versiones documentales, ahora en Oracle, hasta una futura integración documental.
- `SERVICIOS`/`SERVICIO_VERSIONES` reciben las referencias del catálogo de pruebas en la misma transacción. Se conserva `ES_TECNICO='S'`; la publicación de pruebas no acredita portafolio institucional aprobado.
- `CONSECUTIVOS_SOL` coordina los contadores de área/año con el escritor interno 002. El bloqueo de `APP_CONTROL` serializa las operaciones del aplicativo antes de leer la carga y repartir. Auditoría, documentos, reparto y outbox se confirman juntos.
- `FASE_REGISTRO` conserva el valor técnico de 002 y su CHECK congelado. El estado del flujo se guarda en `APP_ESTADO`; no se inventó un `ESTADO_ID` institucional para satisfacer una FK.
- Los 9 registros internos de solicitudes/18 ítems de 002 permanecen conservados. La API carga únicamente los registros completos identificados por `APP_DATOS`, sin presentar fixtures internos como solicitudes funcionales.

Los solicitantes sintéticos importados se vinculan a dos registros técnicos en `DEFENSORES` y a la regional **SIGIP_APP_PRUEBAS**. Esa regional no representa adscripción territorial institucional. Los 204 funcionarios originales y sus relaciones no se modificaron. La identidad institucional continúa pendiente.

## Migración y conservación

SQL nuevo: `backend/src/infrastructure/persistence/oracle/evolution/003-aplicativo-oracle.sql`. Hash registrado en `EVOLUCIONES_NUCLEO`:

```text
003 e5aad8e9a33026892a4e11ce7695c0a36d01c982d15c009b5204a3f265b887b2
```

Los SQL 001 y 002 permanecen intactos, con los hashes de los informes 38/39. El arranque no ejecuta DDL, no aplica migraciones ni crea semillas automáticamente. Exige evolución e importación verificadas; un problema Oracle no habilita SQLite como alternativa.

El primer postcheck detectó que el ALTER TABLE había invalidado `V_CARGA_FUNCIONARIOS`. Se detuvo la finalización, se inventarió la aplicación parcial y se comprobaron columnas, tablas nuevas, triggers, restricciones y conteos originales. Se recompiló únicamente esa vista, con definición idéntica antes/después. Se completaron el registro de control y el ledger tras la revisión; no se repitió el DDL completo. La versión final de 003 incluye explícitamente esa recompilación y queda congelada con el hash anterior. La evidencia conserva el hash del primer intento y el inventario de recuperación.

Para la transferencia se detuvo `sigip-dp`, se creó una copia consistente y verificada de SQLite y se importó todo el estado en una sola transacción Oracle. Se comparó la lectura dentro de la transacción y desde otra conexión tras commit. Después del arranque, el SHA-256 semántico completo seguía coincidiendo con la fuente:

```text
b4108e0438a4da493b4de84ae9ab9ff734ca40a6df286e74abe6724877a1d566
```

Estado transferido: **14 solicitudes, 21 ítems, 9 productos, 5 borradores, 4 operaciones, 40 eventos de auditoría y 24 notificaciones**. Se conservaron usuarios, ejecutores, catálogos, calendarios, políticas, versiones y claves de idempotencia. Los hashes ordenan claves de objetos y conservan el orden de listas; incluyen los bytes documentales.

La comprobación posterior creó un borrador ficticio por la API publicada, reinició systemd, recuperó su contenido desde Oracle y lo archivó lógicamente. Por ello, al cierre hay **6 borradores y 42 eventos de auditoría**: los originales más un borrador técnico archivado y dos eventos de validación. Las colecciones originales restantes conservan su hash; los cinco borradores originales y el prefijo de 40 eventos permanecen idénticos.

Conteos Oracle tras la transferencia y validación: **53 tablas, 27 casos, 23 solicitudes y 39 ítems**; las solicitudes/ítems incluyen los fixtures internos históricos. Hay 204 funcionarios, 19 asignaciones del aplicativo, 27 filas de versiones documentales y cero objetos inválidos. Los 9 productos son una categoría de documento, no el total de versiones de todos los tipos documentales.

El archivo SQLite original y sus copias se conservan como fuente histórica; no se reinicializaron ni borraron. El proceso activo no tiene archivos `.sqlite`, WAL o SHM abiertos. La tarea de copias SQLite quedó deshabilitada para el servicio Oracle. El respaldo Oracle sigue **diferido por decisión previa del usuario**; la copia SQLite no es un respaldo de Oracle ni contiene operaciones futuras realizadas en Oracle.

## Código y límites técnicos

- `backend/src/server.js`: arranque con `RelationalRuntimeRepository`.
- `oracle/relational/runtime-repository.js`: adaptación del contrato completo de los casos de uso al núcleo relacional; transacciones, lectura consistente y escritura de diferencias.
- `runtime-model.js` y SQL 003: entidades complementarias, FKs, restricciones y triggers de inmutabilidad.
- `runtime-migrations.js`: identidad de destino, hash, prerrequisitos y rechazo de aplicaciones parciales; sin reintentos automáticos de DDL.
- `runtime-transfer.js`/`runtime-cli.js`: lectura SQLite sólo para transferencia, validación sin pérdida, manifiestos, importación única y comprobación de lectura.
- `config/index.js`: Oracle por defecto; SQLite sólo permitido con `NODE_ENV=test`. Los dobles en memoria siguen destinados a pruebas/demostraciones explícitas.
- Los módulos SQLite/backup cargan `node:sqlite` sólo al usarlos. El servicio Oracle no abre la fuente anterior.
- Ejemplos de entorno, Docker y PM2 dejan de seleccionar SQLite. `activate-oracle.sh` verifica una configuración/importación existente; no ejecuta el antiguo migrador.
- `oracle:migrate`/`oracle:init` antiguos rechazan la operación y remiten a `oracle:runtime`. Los archivos del adaptador anterior se conservan para contratos históricos y pruebas, sin activarse en el servicio.

La adaptación todavía reconstruye el estado del aplicativo para ejecutar los casos de uso existentes y usa un bloqueo global de escritura. Es una limitación de capacidad que debe medirse antes del piloto institucional; no se declara terminada la modularización ni un modelo analítico Oracle completo.

## Verificación

- Backend: lint, formato y regresión automatizada correctos; 129 pruebas aprobadas y 4 pruebas reales omitidas por sus flags en la ejecución general.
- Oracle 003 explícito: **8 pruebas aprobadas**, incluyendo el contenedor. SQL y restricciones reales: Investigación multiítem, idempotencia, PDF, devolución y aprobación de informe; Víctimas con corrección, versiones, aprobación previa y cierre F171; reserva documental; borradores/revisión; fallo de commit; fallo de FK en segundo ítem con rollback completo; historial protegido y bloqueo entre conexiones. Los fixtures de esa suite se revierten al terminar.
- Frontend: lint, formato y build correctos. No se cambió la interfaz.
- Servicio publicado: perfiles, autenticación, bootstrap de ambas áreas, mantenimiento Oracle, 401 anónimo, 403 de acceso ajeno, escritura/lectura tras reinicio y archivo lógico correctos.
- Fuente original conservada por hashes y referencias; 001/002 intactos, funcionarios originales conservados, cero objetos inválidos y ningún archivo SQLite abierto por el proceso activo.

## Operación y comandos

La configuración activa sigue en `.env`, permisos 600, con `STORAGE_DRIVER=oracle` y credenciales privadas. Se conservaron JWT, CORS, host, puerto, límites de archivos y políticas del servicio. `.env.oracle` anterior no es por sí solo la configuración completa del aplicativo migrado. No imprimir secretos.

Comprobaciones habituales desde `backend`:

```bash
curl -fsS http://127.0.0.1:4000/api/ready
npm run oracle:check
SIGIP_ENV_FILE=/home/RMTDEV/reparto-misiones-dndp/.env npm run oracle:runtime -- verify
systemctl --user status sigip-dp --no-pager
```

Para reproducir la suite real sin conservar sus operaciones:

```bash
SIGIP_ENV_FILE=/home/RMTDEV/reparto-misiones-dndp/.env \
SIGIP_ORACLE_RUNTIME_LIVE=true node --test test/oracle/runtime-live.test.js
```

Para otro entorno de desarrollo con 001/002 ya aplicados, preparar una configuración privada independiente y ejecutar `oracle:runtime -- preflight`, después `migrate`, con `ORACLE_RUNTIME_SCHEMA` y `ORACLE_RUNTIME_SQL_SHA256` explícitos. Detener los escritores de la fuente antes de su copia final; importar una sola vez con `oracle:runtime -- import /ruta/copia.sqlite`; comprobar con `verify /ruta/copia.sqlite` antes de recibir operaciones nuevas. Una importación distinta sobre un destino inicializado se rechaza. Una coincidencia de origen devuelve `YA_IMPORTADO` y no sobrescribe operaciones posteriores. No repetir la migración sobre este servidor.

La evidencia privada está en `~/.local/state/sigip-oracle-cutover-2026-12-02T12-02-19-406Z/`. `~/.local/state/sigip-oracle-cutover-latest-path.txt` apunta a ella: inventario previo, preflight, intento inicial y recuperación, fuente SQLite final, manifiestos, importación, conservación después del arranque y prueba API/reinicio. El directorio y la configuración son privados; no se versionan. El inventario de metadatos no es respaldo Oracle.

El Space público histórico no se actualizó ni se conectó a Oracle. La imagen Docker actual requiere una configuración Oracle de una red autorizada; no contiene credenciales. Una futura publicación debe definir su destino y acceso de forma independiente.

Referencia técnica del tratamiento transaccional y del commit implícito de DDL: [documentación oficial node-oracledb 7](https://node-oracledb.readthedocs.io/en/v7.0.0/user_guide/txn_management.html). La evidencia particular proviene de las pruebas y manifiestos del servidor.
