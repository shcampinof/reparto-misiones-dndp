# Persistencia relacional de SOLICITUDES e ITEMS_SOLICITUD

Estado: incremento 002 **aplicado en Oracle real**, unidad interna de escritura probada. No constituye radicación, aprobación ni reparto operativos. No habilita la API, identidad institucional o interfaz. Continúa la autorización técnica de desarrollo sobre USRADMINBD y el respaldo diferido por decisión del usuario; no se requirió otra copia ni aprobación DBA. Las reglas P permanecen pendientes.

## Fuentes y estado inicial

Se reutilizaron AGENTS.md, el [mapeo 37](37_MAPEO_ESQUEMA_ORACLE.md), la [evolución 38](38_EVOLUCION_NUCLEO_ORACLE.md) y el diccionario original contrastado en ese bloque. HEAD inicial `542d9e3`, árbol limpio, sin staging ajeno. Se consultaron sólo columnas, nulabilidad, claves/FKs y conteos relevantes; no se repitió la auditoría de historias ni se extrajeron personas reales.

El registro Oracle y los bytes locales de 001 coinciden en `c1ed4a5216e22bdc1c339b71199efc270bc13c9a0aa0b29e657db016e12dc576`. **No se modificó 001.** Había 9 casos técnicos existentes, 0 solicitudes, 0 ítems y 0 defensores. La BD tenía 31 tablas; los maestros conservaban los conteos de la guía 38, incluidos 204 funcionarios.

Reglas de fundamento: RN-ALC-004/005 (D, granularidad), RN-COM-011/012/015/016/031/050 (C/D, consecutivos, transacciones, versiones y reparto futuro), RN-INV-006/007 (C, multiítem) y RN-VIC-020/052 (C, bifurcación preservada). Ningún estado, cifra, actor institucional o plazo P se aprueba por esta entrega.

## Dependencias de cabecera y cambios mínimos

| Campo / estructura | Decisión 002 |
|---|---|
| SOLICITUD_ID, AREA_ID, CONSECUTIVO | PK/área/consecutivo de cabecera preservados; clave pública única estable |
| DEFENSOR_ID, REGIONAL_ID | Permanecen obligatorios. La regional procede del solicitante referenciado, no de una selección arbitraria. FK compuesta nueva a DEFENSORES garantiza defensor/área/regional coherentes |
| FECHA_SOLICITUD | Permanece obligatoria. Fecha del reloj técnico de servidor, con sesión UTC; el DATE heredado no gana zona horaria por ello |
| ESPECIALIDAD_ID, ESTADO_ID de cabecera | Se vuelven anulables, sin retirar columnas ni FKs existentes. No representan servicio/estado agregado del modelo nuevo. El repositorio no los rellena con valores de conveniencia |
| CASO_ID, CLAVE_PUBLICA, REVISION | Se vuelven NOT NULL tras comprobar solicitudes vacías. Se mantienen FKs y CHECK de revisión/versión de 001; no se hace backfill ficticio |
| FUNCIONARIO_ID y fechas de asignación/límite/entrega | Siguen anulables y no se escriben. No existe asignación, plazo o producto implícitos |
| ITEMS_SOLICITUD.ESTADO_ID | Anulable: no seleccionar un estado operativo para superar una FK. FASE_REGISTRO obligatoria `CREADO_INTERNO` indica únicamente persistencia técnica. Cliente no suministra estados |
| Servicios y versiones | Nuevas SERVICIOS (área/código/nombre/marca técnica) y SERVICIO_VERSIONES (área/código/versión, activo, vigencia). FK compuesta desde ítem; no referencia ESPECIALIDADES ni importa el portafolio |
| Solicitantes | DEFENSORES agrega CLAVE_PUBLICA opcional única; no se convierte en usuario autenticado ni se activan cuentas demo. Se conserva su PK y todas sus columnas previas |

`DELITO_ID`, `HECHO_ID`, `LEY_ID`, prioridad, urgencia, audiencia, relación padre/ampliación y narrativa de cabecera conservan sus columnas/restricciones; este contrato mínimo no admite esos campos ni completa formularios de dominio. La selección del servicio no equivale a una especialidad; su relación institucional muchos-a-muchos y gobierno de publicación siguen pendientes. ACTIVO/vigencia de una versión y ES_TECNICO no acreditan aprobación funcional.

Se preservan físicamente las nueve columnas y la vista heredadas. No se utiliza V_CARGA_FUNCIONARIOS como carga del nuevo modelo. El CHECK de cinco ampliaciones y CK_SOL_AMPLIACION permanecen intactos y fuera del alcance; no se aprueban ni replican en la estructura nueva.

## SQL y ejecutor

Archivo nuevo: `backend/src/infrastructure/persistence/oracle/evolution/002-solicitudes-items.sql`. Hash aplicado:

```text
48dc313429556f69f8c3d5168f4f559b2104b07db9c092bc67c05e052ed3e981
```

El ejecutor acepta un cuarto argumento explícito `002`; por defecto sigue usando `001`. Desarrollo requiere `USER_AUTHORIZED_DEVELOPMENT_002` en una configuración privada independiente, con hash de 002. La autorización 001 no permite ejecutar 002. Se conservan modos development/isolated-copy, identidad efectiva, rechazo SYS/SYSTEM, cuota/permisos, bind de parámetros y hash de bytes ejecutados. No se ejecuta el migrador antiguo SIGIP_* ni se modifica ORACLE_ALLOW_EXISTING_SCHEMA=false.

Preflight 002 conserva guardas de objetos/restricciones/índices, triggers, jobs, dependencias, grants y sinónimos. Exige 001 registrado con su hash, 31 tablas, ausencia de objetos/columnas de 002, nulabilidad original esperada y cero solicitudes/ítems antes de endurecer NOT NULL. Mantiene conteos de todas las tablas existentes y texto de vista para cotejo al final. Un dato nuevo o deriva requiere revisión, no borrado ni desactivación de guardas.

El estado de 002 incluye tablas, columnas y las seis modificaciones de nulabilidad; puede detectar una aplicación parcial que sólo alcanzó ALTER TABLE antes de crear las tablas nuevas. No reaplica registros existentes ni admite hash diferente. DDL puede confirmar parcialmente: el rollback DML no lo revierte. Si apareciera un fallo, detener, inventariar y decidir recuperación con el estado real; el respaldo sigue diferido y no se promete una restauración inexistente. El inventario privado no es respaldo.

Se ejecutaron preflight, apply **una sola vez**, y postcheck en Oracle 19.23, USRADMINBD; los tres finalizaron OK. Postchecks, comparaciones y registro de evolución coinciden. 002 queda congelado; futuros cambios de estructura necesitan otro archivo.

Objetos agregados: cinco tablas (`SERVICIOS`, `SERVICIO_VERSIONES`, `CONSECUTIVOS_SOL`, `ENVIOS_SOL`, `REGISTRO_PERSISTENCIA`), trigger de inmutabilidad del registro técnico y sus PKs/FKs/índices. Resultado: 36 tablas, 311 restricciones, 76 índices y 27 secuencias. Sin eliminación de tablas, columnas ni registros.

## Repositorio, transacción e idempotencia

`oracle/relational/requests.js` implementa `RelationalRequests` y `writeSubmission`, reutilizando `RelationalCases` y `oracleUnitOfWork` ya validados. Todos operan en la misma conexión; sólo la unidad de trabajo hace commit. Ante error revierte toda la operación y devuelve conexión; los repositorios individuales no confirman.

Contrato interno: `{areaCode, actor, submissionKey, case:{identifierType,identifier}, requesterKey, items:[{number,serviceCode,serviceVersion}]}`. Valida SPOA textual y ceros; orden 1..N, versiones enteras positivas, campos permitidos y referencias activas/vigentes. Rechaza atributos como estado, ejecutor o plazo enviados por el llamador. `actor` es autoría técnica proporcionada por el futuro caso de uso, **no identidad autenticada por este módulo**. No hay endpoint que permita actuar institucionalmente con sólo ese texto.

Secuencia de escritura:

1. Normaliza de forma explícita y calcula SHA-256 de contenido pertinente (área, actor, identidad jurídica, solicitante y lista ordenada de servicios/versiones). Excluye clave de envío y valores aleatorios. No persiste narraciones sensibles ni un agregado JSON.
2. Reserva `ENVIOS_SOL` mediante PK `(AREA_ID,ACTOR,CLAVE_ENVIO)`, huella y clave pública de solicitud. La FK a la solicitud es diferida hasta commit para no permitir reservas huérfanas confirmadas. Misma clave/huella devuelve la solicitud original; distinta huella produce `REQUEST_IDEMPOTENCY_CONFLICT`. Una carrera espera la transacción ganadora mediante unicidad Oracle.
3. Resuelve solicitante por clave pública y área; obtiene su regional, verificando que ambos estén activos. Crea/reutiliza caso por identidad natural con el repositorio existente.
4. Genera consecutivo en `CONSECUTIVOS_SOL`, PK área/año. Inserción inicial tolera únicamente conflicto único y un UPDATE transaccional incrementa con RETURNING, bajo bloqueo de fila Oracle. Año proviene del reloj institucional Bogotá; no de un año enviado por cliente. No se usa contador en memoria, COUNT o MAX+1 para asignar IDs/consecutivos. No se aprueba continuidad sin huecos. El formato respeta el límite heredado de 30 caracteres y falla explícitamente si no cabe.
5. Inserta cabecera con caso, solicitante/regional, clave y revisión; crea todos los ítems con servicio/versión validado y bloqueado durante la operación. Inserta traza `CREACION_INTERNA`, actor y huella en REGISTRO_PERSISTENCIA, protegida contra UPDATE/DELETE.
6. Recupera cabecera e ítems y confirma sólo si todo terminó bien. Fallo incluso en segundo ítem revierte caso nuevo, cabecera, ítem previo, contador, reserva y traza. Si el caso ya existía, permanece intacto.

Consultas `findByPublicKey(areaCode,key)` y `findByCase(areaCode,caseKey)` filtran por área y devuelven ítems ordenados. PK numérica representada como texto y clave pública estable; no se reconstruye el runtime JSON ni se carga todo el agregado. Personas, documentos, términos, versiones aprobadas y reparto no forman parte de esta unidad mínima.

## Pruebas y conservación real

Se agregaron seis pruebas unitarias/de contrato: normalización/huella determinista, rechazo de datos operativos/orden/SPOA inválidos, reintento/conflicto sin duplicación, rollback/liberación por solicitante inválido, preparación/hash/autorización de 002 e inmutabilidad de 001, y detección parcial tras sólo cambiar nulabilidad. No son un motor SQL ni sustituyen las siguientes pruebas reales.

`test/oracle/requests-live.test.js` usa flag independiente `SIGIP_ORACLE_REQUESTS_LIVE=true`, verifica identidad/ledger 002 y registra fixtures mínimos explícitos. Crea dos solicitantes ficticios `SIGIP_TEST_DEF_INV/VIC`, con correos example.invalid y una regional `SIGIP_TEST_REGION`; no reutiliza funcionarios ni personas reales. Crea cinco servicios/versiones técnicos (dos por área y uno exclusivo de INV para rechazo desde VIC). No publica un catálogo institucional, no crea roles/cuentas demo ni simula SSO.

Oracle detectó inicialmente ORA-01745 por el bind reservado `:number` al insertar un ítem. Se corrigió únicamente el repositorio a `:itemNumber`; **no se cambió ni repitió DDL**. Las operaciones fallidas se revirtieron; se conservaron logs privados de los intentos. La prueba de contrato no había detectado esta diferencia del driver: el resultado real se distingue expresamente.

La ejecución real corregida aprobó **8 escenarios (9 tests contando el contenedor)**:

- Dos ítems y un caso; consulta desde otra conexión; ceros iniciales y área ajena sin acceso.
- Segunda solicitud sobre el caso existente y consulta por caso/área.
- Reintento idempotente y conflicto por contenido diferente, con conteos intactos.
- Dos envíos iguales concurrentes con una sola solicitud.
- Cuatro envíos distintos concurrentes, mismo caso y consecutivos distintos.
- Segundo ítem inválido: rollback de todos los componentes, incluido contador; el mismo envío puede corregirse y luego completarse.
- Fallo sobre caso existente conserva caso; solicitante ajeno y estado de cliente rechazados; conexiones devueltas.
- Otra área conserva caso separado y rechaza servicio exclusivo de un área ajena.

Comparación inmediatamente tras apply: todos los conteos originales preservados salvo nueva fila del ledger; columnas existentes preservadas salvo las seis modificaciones autorizadas de nulabilidad; sólo se retiraron tres NOT NULL incompatibles. Índices, secuencias y vista originales preservados. La obligatoriedad nueva añadió sus restricciones sin inventar datos.

Comparación final tras fixtures/pruebas: 204 funcionarios y relaciones intactos; maestros originales no se actualizaron ni borraron. Únicas adiciones a tablas maestras originales: una regional y dos solicitantes técnicos autorizados. REGIONALES tiene 35 filas y DEFENSORES 2, ambas adiciones identificables como SIGIP_TEST_*. CASOS pasó de 9 a 13, conservando los anteriores. Hay **9 solicitudes, 18 ítems, 9 envíos y 9 trazas**, todos técnicos; cero reservas huérfanas y suma de consecutivos 9. Todas las solicitudes tienen especialidad, estado operativo, funcionario y fecha límite en NULL; los ítems tienen estado operativo NULL. Los registros de prueba se conservan para auditoría, sin limpieza destructiva.

Regresión backend de cierre: `npm run check` aprobó lint, formato y **125 pruebas**, con **3 Oracle reales omitidas por sus flags**. La ejecución explícita de solicitudes real arriba sí pasó. Los resultados anteriores de CASOS siguen documentados en 38; no se declara validado el adaptador SIGIP_* por estas pruebas.

## Comandos y evidencia reproducible

Desde `backend`; la configuración privada copia credenciales sin imprimirlas y mantiene las confirmaciones autorizadas de desarrollo. No sobrescribe .env ni .env.oracle:

```bash
sha256sum src/infrastructure/persistence/oracle/evolution/001-caso-solicitud-item.sql src/infrastructure/persistence/oracle/evolution/002-solicitudes-items.sql
export SIGIP_ORACLE_REHEARSAL_ENV=/home/RMTDEV/.local/state/sigip-development-002/development.env
# Historial ejecutado: no repetir apply sobre 002 ya aplicado.
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js preflight /home/RMTDEV/.local/state/sigip-development-002/preflight.jsonl 002
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js apply /home/RMTDEV/.local/state/sigip-development-002/apply.jsonl 002
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js postcheck /home/RMTDEV/.local/state/sigip-development-002/postcheck.jsonl 002
SIGIP_ORACLE_REQUESTS_LIVE=true node --test test/oracle/requests-live.test.js
node --test test/oracle/requests.test.js test/oracle/rehearsal.test.js test/oracle/relational-cases.test.js
npm run check
```

Informes privados (600) en `~/.local/state/sigip-development-002/`: metadatos/conteos antes, después de apply y después de pruebas; comparaciones; ledger y controles finales; preflight/apply/postcheck JSONL; logs fallidos y `live-fixed-bind.log` correcto, regresión `backend-check.log`. No contienen filas personales de funcionarios y no se versionan. Son evidencia técnica, **no respaldo**. El respaldo/recuperación sigue diferido por decisión del usuario, sin fabricar evidencia de restauración.

Archivos de implementación: SQL 002; `relational/requests.js`; extensión explícita de ejecutor/configuración/CLI; pruebas requests/requests-live; comentario del ejemplo de desarrollo y guías 36/38/39. El SQL 001 y su hash permanecen intactos. La aplicación sigue `active` con `/api/ready` en SQLite, sin cambio de interfaz ni endpoints.

Pendientes: modelo y autorización de radicación real, publicación de servicios y relación especialidades, versiones sometidas/aprobadas, personas/documentos, asignaciones explicables, términos/calendarios, outbox y autenticación institucional. Esas capacidades no se consideran implementadas por confirmar esta escritura interna.
