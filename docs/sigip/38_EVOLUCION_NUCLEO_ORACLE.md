# Evolución del núcleo Oracle: caso, solicitud e ítem

Fecha: 11-nov-2026. **Expansión preparada; no aplicada.** Revisión del incremento 001 para ensayarlo en una copia autorizada de la BD de desarrollo existente. Conserva la vista y las nueve columnas heredadas. No autoriza ejecución, activación, migración de SQLite, inserción de identidades sintéticas ni otros módulos.

**Estado actualizado:** el incremento se aplicó y CASOS se probó en Oracle real bajo la autorización técnica posterior del usuario para `USRADMINBD`. La [sección 9](#9-aplicación-real-en-desarrollo-autorizado) sustituye los bloqueos históricos de copia obligatoria y respaldo previo para esta modalidad. Las secciones anteriores conservan la trazabilidad del diseño y la modalidad de copia; no describen el estado final aplicado.

Evolución siguiente: [39 — Solicitudes e ítems, incremento 002](39_PERSISTENCIA_SOLICITUDES_ITEMS_ORACLE.md). Se resuelve allí la obligatoriedad transitoria de la cabecera sin modificar el archivo ni el hash del incremento 001 aplicado.

## 1. Fuentes, precedencia y autorización

Se reutilizan [mapeo 37](37_MAPEO_ESQUEMA_ORACLE.md), [guía 36](36_ENTORNO_LINUX_Y_ADAPTADOR_ORACLE.md), AGENTS.md y el contrato vigente documentado en 17, con actualizaciones 27/30/33 y adaptador Oracle de `9d009da`. La autorización actual permite preparar la alternativa de evolución de las tablas existentes, en lugar de continuar la recomendación anterior de solicitar otro esquema. **No demuestra que `USRADMINBD` sea exclusivo ni autoriza aplicarle DDL ahora.**

Reglas que respaldan el diseño: RN-ALC-002/004/005/006 (áreas y granularidad separadas, C/D), RN-COM-011/012/015/016 (identificadores, transacciones y versiones, C/D), RN-INV-006/007 (multiítem, C), RN-VIC-020/021/052 (aprobación previa y cierre ordinario propio, C). P de plazos, cobertura, ampliaciones y RACI se mantienen pendientes; las decisiones D de pruebas no se convierten en aprobación institucional.

**Actualización de fuente:** el diccionario original ya se contrastó desde `/home/RMTDEV/sigip-fuentes/Diccionario_y_Explicacion_Modelo_Datos.docx` en el bloque de infraestructura/repositorio. El documento de agosto de 2026 confirma códigos de áreas `INV`/`VIC`, SPOA textual de 21 dígitos, cabecera única con especialidad/ejecutor y vista de carga heredada. También propone seis asignaciones, cinco ampliaciones, plazos y semáforos; no sustituye las decisiones P ni las actualizaciones posteriores del contrato. Su afirmación de que todos los pendientes se resuelven sin cambios estructurales no cubre multiítem, snapshots ni auditoría del contrato actual. Sus cifras declaradas de 385 delitos y 205 funcionarios difieren de los conteos recientes de 384 y 204: no se conciliaron registros ni se extrajeron datos personales. El acta de exclusividad, inventario completo DBA y respaldo/restauración de una copia siguen pendientes. No se modificaron archivos personales de Windows ni se versionó el original.

## 2. Estado real: registros, exclusividad y dependencias

Diagnóstico nuevo de sólo lectura, 11-nov-2026 **15:42:04 Bogotá / 20:42:04 UTC**. Oracle 19.23; usuario y esquema `USRADMINBD`. Se consultaron conteos exactos, metadatos y una definición de vista; no se extrajeron nombres, cédulas, correos ni contenido de registros. Evidencia privada fuera de Git: `/tmp/sigip-oracle-evolution-diagnostic.json` y `/tmp/sigip-oracle-evolution-view.json`. Temporales con acceso restringido; no constituyen respaldo.

| Tablas con registros | Conteo exacto |
|---|---:|
| AREAS | 2 |
| DELITOS | 384 |
| ESPECIALIDADES | 19 |
| ESTADOS / ESTADO_AREA | 11 / 19 |
| FORMATOS | 11 |
| FUNCIONARIOS | 204 |
| FUNCIONARIO_COBERTURA / FUNCIONARIO_ESPECIALIDAD / FUNCIONARIO_LEY | 20 / 233 / 89 |
| HECHOS_VICTIMIZANTES / LEYES | 11 / 9 |
| REGIONALES | 34 |
| ROLES / ROL_AREA | 7 / 12 |

Las otras trece tablas tienen cero filas: `ALERTAS`, `ANEXOS`, `BRIGADAS`, `BRIGADA_ATENCIONES`, `DEFENSORES`, `ESPECIALIDAD_DETALLE`, `HISTORIAL_ESTADOS`, `IMPROCEDENCIAS`, `LIQUIDACIONES`, `OBSERVACIONES`, `REPORTES_PROBLEMA`, `SOLICITUDES`, `SOLICITUD_VICTIMAS`. Por tanto, **la BD contiene registros, aunque el núcleo transaccional esté vacío**. No se determinó si los funcionarios son datos reales o sintéticos; se tratan como información protegida y no se modifican. Los conteos no prueban que los catálogos estén aprobados.

**Exclusividad: por confirmar.** `ALL_DEPENDENCIES` y `ALL_CONSTRAINTS` no mostraron dependencias ni FKs entrantes de otros propietarios visibles; `ALL_SYNONYMS` no mostró sinónimos hacia el usuario. `USER_TAB_PRIVS_MADE` sólo mostró `PUBLIC / INHERIT PRIVILEGES` sobre el usuario, no SELECT/DML sobre las tablas. Se observaron cero DB links, jobs del scheduler y jobs antiguos del usuario. Esto no inventaría accesos de usuarios con privilegios de sistema, conexiones externas, SQL dinámico, procesos fuera de Oracle ni objetos que el usuario no puede ver. DBA debe confirmar uso exclusivo de desarrollo y consumidores antes de cualquier ejecución.

**Dependencia interna conocida:** `V_CARGA_FUNCIONARIOS` depende de `FUNCIONARIOS`, `SOLICITUDES` y `ESTADOS`; los objetos observados están válidos. Su definición cuenta solicitudes con un solo ejecutor y estados `ASIGNADA`, `EN_PROCESO`, `PENDIENTE_APROBACION`. Esa fórmula no representa carga por ítem ni acredita estados/carga aprobados. No se consultaron resultados de la vista. **Este incremento la conserva con su definición original**, sin convertirla en fuente de carga del modelo nuevo. Sólo prepara recompilación si Oracle la invalida al ampliar la tabla, sin reemplazarla. Su retirada queda para un incremento posterior al repositorio relacional validado y a la revisión de consumidores.

La evidencia anterior del servicio sigue vigente para este diseño: aplicación en SQLite, no en Oracle. No se reinició ni reconfiguró. `ORACLE_ALLOW_EXISTING_SCHEMA=false` se verificó al consultar y no se modificó.

## 3. Decisión del primer incremento

Preparar una **expansión** del núcleo relacional, sin copiar el modelo de fragmentos JSON ni ejecutar la migración `SIGIP_*` en paralelo. Reutilizar `SOLICITUDES` y sus claves compatibles; crear `CASOS` e `ITEMS_SOLICITUD`. Mantener maestros, relaciones, columnas e índices originales. La convivencia es transitoria: los campos/vista heredados no se interpretan como fuentes operativas del modelo nuevo ni se sincronizan mediante triggers. El alcance no permite todavía utilizar la API completa contra este esquema.

```mermaid
erDiagram
    AREAS ||--o{ CASOS : contextualiza
    CASOS ||--o{ SOLICITUDES : origina
    SOLICITUDES ||--o{ ITEMS_SOLICITUD : contiene
    ESTADO_AREA ||--o{ ITEMS_SOLICITUD : permite_catalogar
```

| Entidad | Diseño preparado y garantías |
|---|---|
| CASOS (nueva) | `CASO_ID NUMBER` identidad y PK; `CLAVE_PUBLICA` única para correspondencia estable con IDs de API; `AREA_ID` FK; tipo `SPOA/RADICADO`; identificador textual sin espacios extremos, único por área/tipo/valor. SPOA de 21 dígitos; sin patrón inventado para radicado. Fecha de creación con zona. UNIQUE `(CASO_ID,AREA_ID)` soporta la FK compuesta de solicitud |
| SOLICITUDES (reutilizada) | Preserva todas las columnas, PK, consecutivo, FKs, CHECKs e índices originales. Agrega `CASO_ID` y `CLAVE_PUBLICA` anulables; `REVISION DEFAULT 1` también anulable. UNIQUE sobre clave pública sólo exige unicidad cuando se proporciona. FK `(CASO_ID,AREA_ID)` impide referenciar un caso de otra área **cuando hay CASO_ID**; NULL no obliga a enlazar un caso. UNIQUE `(SOLICITUD_ID,AREA_ID)` habilita relación compuesta con ítems |
| ITEMS_SOLICITUD (nueva) | PK identidad, clave pública única, FK compuesta a solicitud/área; número de ítem positivo único dentro de solicitud; código de servicio y versión positiva explícitos; estado propio con FK `(ESTADO_ID,AREA_ID)` a `ESTADO_AREA`; revisión positiva y fecha con zona. No hay máximo de ítems ni elección de ejecutor |
| EVOLUCIONES_NUCLEO (nueva, técnica) | Identificador de incremento, SHA-256 suministrado tras verificar el archivo y fecha de aplicación. No equivale a `SIGIP_MIGRACION`, ni permite que el adaptador anterior abra este esquema |

**Servicio no equivale a especialidad.** El código/versión del ítem es una referencia de dominio, no una FK disfrazada a `ESPECIALIDADES`. El catálogo institucional versionado de servicios y su relación muchos-a-muchos con especialidades requieren un incremento posterior: este script no los crea ni precarga. Hasta entonces la base garantiza presencia y formato básico de esa referencia, **no existencia, publicación o vigencia del servicio**. Es una brecha explícita que bloquea operaciones reales, no un permiso para inventar servicios. `ESPECIALIDADES` y sus vínculos existentes se conservan sin reinterpretarlos.

`CLAVE_PUBLICA` es identificador técnico estable y opaco, no cédula/correo ni identidad de persona. El futuro adaptador deberá conservar los IDs actuales de API o asignar claves nuevas sin renumerar históricos. Los IDs numéricos internos se generan por identidad, nunca por `COUNT(*)`.

### Convivencia temporal y retirada posterior

El SQL 001 **no elimina ni renombra** `V_CARGA_FUNCIONARIOS` ni las columnas `SPOA`, `RADICADO`, `ESPECIALIDAD_ID`, `ESTADO_ID`, `FUNCIONARIO_ID`, `FECHA_ASIGNACION`, `FECHA_LIMITE`, `FECHA_ENTREGA` y `PROGRESO` de `SOLICITUDES`. No cambia sus restricciones, índices o valores. El destino funcional del modelo nuevo sigue siendo:

- Identificador jurídico en `CASOS`; solicitudes distintas pueden compartir caso. No leer automáticamente el SPOA/radicado heredado como identidad de un caso ya conciliado.
- Estado propio en el ítem; el estado de la solicitud será agregado derivado de sus ítems, sin imponer una única máquina a ambas áreas. No tomar `SOLICITUDES.ESTADO_ID` como ese agregado nuevo.
- Servicio/versión pertenecen al ítem; especialidad se resolverá por el catálogo/estrategia correspondiente, sin libre elección del ejecutor.
- Ejecutor, asignación, plazo y entrega necesitarán sus estructuras/versiones en incrementos posteriores; **no se crea un historial ficticio ni una asignación implícita en este incremento**.
- Porcentaje subjetivo no es mecanismo operativo del modelo nuevo, aunque la columna heredada permanezca. Las actuaciones siguen pendientes de su mapeo posterior.

**Retirada en un incremento de contracción posterior:** sólo después de validar el repositorio relacional, conciliar cualquier escritura heredada, cubrir asignaciones/versiones y sustituir consumidores de la vista. Ese incremento deberá inventariar dependencias, aprobar el corte de escritores antiguos y preparar respaldo, verificaciones y DDL propios. No hay `DROP`, `SET UNUSED`, renombrado ni retirada de restricciones originales en el SQL 001. Conservar físicamente esas estructuras permite ensayar expansión; no declara equivalencia funcional ni autoriza doble escritura sin estrategia.

### Restricciones transitorias y efecto sobre escritores

| Objeto/campo | Expansión 001 | Antes de activar el repositorio relacional |
|---|---|---|
| `SOLICITUDES.CASO_ID` | Anulable, sin default ni caso ficticio; FK validada si se proporciona | Backfill/conciliación explícitos y `NOT NULL` validado; ninguna solicitud radicada sin caso |
| `SOLICITUDES.CLAVE_PUBLICA` | Anulable y UNIQUE; permite múltiples solicitudes heredadas sin clave | Claves estables conciliadas para todas las solicitudes y `NOT NULL` validado |
| `SOLICITUDES.REVISION` | Anulable, `DEFAULT 1` para omisión; CHECK positivo/entero acepta NULL. No se usa `DEFAULT ON NULL` | Backfill de revisión y `NOT NULL`; operaciones del adaptador con control optimista real |
| Campos obligatorios de nuevas `CASOS` e `ITEMS_SOLICITUD` | Sus `NOT NULL`, PKs, UNIQUE, CHECKs y FKs son obligatorios desde su creación; no afectan columnas de INSERT sobre tablas heredadas | Mantenerlos y completar catálogo/versión de servicio, solicitudes con ítems y garantías aún pendientes |
| Campos heredados obligatorios (`ESPECIALIDAD_ID`, `ESTADO_ID`, etc.) | Permanecen exactamente como están: un futuro escritor nuevo aún no puede omitirlos si escribe en la cabecera heredada | Resolver en el incremento de transición/contracción antes del corte. No rellenarlos con especialidades/estados ficticios ni inventar equivalencias para que el INSERT funcione |

Los escritores heredados con lista explícita de columnas pueden omitir las tres columnas nuevas: caso/clave quedan NULL y revisión recibe 1; un NULL explícito en cualquiera sigue permitido. Esto evita introducir un `NOT NULL` nuevo sobre la tabla existente. **No garantiza compatibilidad de todos los escritores:** `INSERT INTO SOLICITUDES VALUES (...)` sin lista cambia de aridad al agregar columnas; `SELECT *`, ORM/introspección, cargas y contratos posicionales pueden cambiar de forma. Deben inventariarse y ensayarse en la copia antes de reabrir escritores. No se añaden columnas invisibles ni se oculta ese riesgo.

Mientras se permita escritura heredada, pueden aparecer solicitudes sin caso/clave/revisión o sin ítems; incluso un ítem nuevo podría referenciar una solicitud aún no conciliada porque su FK verifica solicitud/área, no obligatoriedad del caso. Es una limitación transitoria, no el contrato operativo. El ensayo no habilita escritores nuevos ni deriva casos o aprobaciones automáticamente. El corte final exigirá cero faltantes, repositorio probado y una migración posterior de obligatoriedad; este script no prepara ni aplica esa migración.

`FECHA_SOLICITUD DATE` y las demás fechas existentes no se convierten sin una política de origen/zona confirmada; las columnas nuevas usan `TIMESTAMP WITH TIME ZONE`. `REVISION` es control optimista futuro, no snapshot de envío ni sustituto de versionado. La API deberá exigir solicitud radicada con al menos un ítem mediante transacción; la FK permite por sí sola cero hijos y no certifica esa invariante. También corresponde al dominio validar tipo de identificador por área y servicio vigente, además de las FKs.

`SOLICITUD_PADRE_ID` permanece como vínculo entre solicitudes relacionadas, no como caso ni como ítem. `NUMERO_AMPLIACION` y el CHECK `SYS_C007877 BETWEEN 0 AND 5` se conservan **como incompatibilidad conocida pendiente de su incremento**, sin presentarlo como regla aprobada ni replicarlo en las tablas nuevas. Antes de habilitar ampliaciones debe resolverse con trazabilidad y migración propia; conservarlo aquí no habilita esa operación.

## 4. Script preparado y tratamiento de registros

Archivo: [001-caso-solicitud-item.sql](../../backend/src/infrastructure/persistence/oracle/evolution/001-caso-solicitud-item.sql).

Está en `oracle/evolution/`, **fuera de** `oracle/migrations/`: `oracle:migrate` sólo conoce el archivo fijo `001-domain.sql`, que no se cambia. No se modifica el CLI ni se añade automatismo para aplicar esta evolución. No ejecutar `oracle:init`, `activate-oracle.sh` ni `OracleRepository.open()` para revisarla.

El script se prepara para SQL*Plus/SQLcl, sesión nueva sin DML pendiente, con salida por error. Requiere cinco argumentos de un operador autorizado: (1) esquema **destino de la copia**, identificador ordinario sin comillas; (2) `COPIA_DESARROLLO_AISLADA_REVISADA`; (3) `RESPALDO_RESTAURADO_VERIFICADO`; (4) `ESCRITORES_DETENIDOS`; (5) SHA-256 externo de esta versión del archivo. El destino no está fijado a `USRADMINBD`: usuario de sesión y esquema actual deben coincidir ambos con el argumento, que no puede ser SYS/SYSTEM. No sirve cambiar sólo `CURRENT_SCHEMA` desde otra cuenta. Parámetros de sustitución son texto controlado por el operador, sin comillas, expresiones SQL ni secretos.

Las confirmaciones **no prueban** aislamiento, autorización ni respaldo: requieren acta/evidencia DBA para la copia concreta. Esta revisión sólo prepara el ensayo, no autoriza ejecutar sobre `USRADMINBD`. El clone debe conservar los 28 nombres de tabla y demás línea base; puede tener dueño e identidades/nombres `SYS_*` remapeados. El SQL valida la PK de `ESTADO_AREA` por columnas y el CHECK de cinco por expresión, sin depender de sus nombres generados originales. Las referencias del DDL son locales al usuario autenticado; la vista debe depender de las tablas de la copia, no del esquema de origen.

Preverificaciones antes de cualquier DDL:

1. Identidad/esquema destino, parámetros y SHA-256 válido; inventario exacto de 28 nombres de tablas, 192 columnas de tablas (sin contar la vista), 219 restricciones, 52 índices y 24 secuencias; ausencia de objetos, columnas y nombres de restricciones destino. PK de `ESTADO_AREA`, nueve columnas heredadas y CHECK de cinco existentes. Los conteos no sustituyen el diff completo con la extracción 37 antes de autorizar.
2. Sin objetos inválidos, restricciones deshabilitadas/no validadas, triggers, jobs, DB links, grants de datos, sinónimos o dependencias visibles adicionales. El privilegio `PUBLIC INHERIT PRIVILEGES` de usuario no se confunde con grant de datos. La visibilidad debe completarse por DBA.
3. Conteo de **todas** las tablas originales en memoria de la sesión. Se exige cero en las once tablas operativas que podrían perder semántica al separar el núcleo, incluidas solicitud, personas, anexos, historia, alertas, liquidaciones, problemas y brigadas. Conserva maestros sin leer su contenido.
4. Vista existente con texto no nulo de hasta 4000 caracteres y las tres dependencias locales esperadas. Captura de definición/longitud, firmas de columnas, restricciones e índices originales y columnas de índices para cotejo posterior. Los defaults y todas las propiedades físicas no se comparan por esas firmas: el diff DBA de metadatos completa ese alcance.
5. Ventana de mantenimiento en la copia con escritores detenidos por DBA; el script no pretende mantener un bloqueo sobre tablas durante toda una secuencia DDL, que confirma implícitamente.

**Registros existentes:** no se hace backfill ni se fusionan casos o crean ítems ficticios. Se conservan maestros y datos originales y se cotejan sus conteos al final. Aunque las columnas nuevas son anulables, **se mantiene la guarda de cero filas en las once tablas operativas** del estado revisado: no se amplía silenciosamente el alcance a una copia transaccional poblada. Si aparece una sola fila en ellas, se detiene antes del DDL y se requiere otro plan/revisión, sin saltar controles ni inventar aprobaciones. Registros nuevos por escritores heredados después del ensayo también requerirán conciliación antes del corte final. No se migra SQLite.

Postverificaciones preparadas: 31 tablas (28 originales y tres nuevas); conteos originales idénticos; caso/ítem vacíos; las nueve columnas heredadas presentes y todas las firmas originales conservadas; misma definición/longitud de vista válida; las tres columnas nuevas de solicitud anulables; tres FKs nuevas presentes; restricciones validadas, índices válidos, ausencia de objetos inválidos y permanencia del CHECK de cinco como pendiente. Si Oracle invalida la vista, sólo se prepara `ALTER VIEW ... COMPILE`, sin reemplazar su texto ni cambiar su fórmula. Después de las comprobaciones se registra `001-caso-solicitud-item` con hash en `EVOLUCIONES_NUCLEO`.

No es reejecutable ni se ocultan errores de objeto existente. Si falla, parte del DDL puede estar confirmada sin registro final; detenerse, inventariar y recuperar con DBA. El hash registrado es el valor externo suministrado, no una verificación del contenido del archivo desde Oracle.

## 5. Cambios necesarios en el adaptador (no implementados)

El actual `OracleRepository` **no podrá utilizar** este incremento: espera `SIGIP_MIGRACION`, `SIGIP_CONTROL`, tablas JSON y `encodeState/decodeState` sobre el estado completo. Renombrar tablas o permitir esquema existente no lo corrige.

Para una implementación futura:

1. Separar la conexión compartida del mapeo de persistencia. Mantener binds, rollback/cierre y UTC; crear un repositorio explícito para la línea relacional, sin autoaplicar DDL ni semillas al abrir. `ORACLE_ALLOW_EXISTING_SCHEMA` permanece falso; no usar el migrador anterior como bypass.
2. Mapear claves públicas↔PK numéricas y reutilizar FKs/catálogos con significado confirmado. Leer/escribir caso, solicitud e ítems con unidades de trabajo acotadas; no volcar el agregado JSON en las tablas nuevas.
3. Crear caso o reutilizar el existente por clave única bajo concurrencia; radicar solicitud y todos sus ítems en una transacción; controlar consecutivo por área/año y revisión optimista. Antes de activarlo, completar backfill y obligatoriedad de columnas nuevas y resolver los `NOT NULL` heredados en la transición. No inferir aprobación ni fechas de asignación a partir de la creación del ítem.
4. Sustituir la carga de la vista anterior por una lectura de asignaciones activas por ítem, sólo cuando existan modelo y política correctos; no reutilizar sus tres estados como una regla común.
5. No habilitar la API completa hasta mapear versiones sometidas/aprobadas, personas, asignaciones y explicación de reparto, documentos reservados, historial, políticas/calendarios, identidad y outbox. Las tablas originales de anexos/personas/historia seguirían relacionadas con solicitud; no se las presenta como equivalentes a versiones/ítems.

Archivos afectados en esa fase: `oracle/repository.js`, `codec.js`, `model.js` o sus reemplazos explícitos para esta línea; composición `server.js`/`app/create-app.js`; verificación de evolución independiente de `migrations.js`; pruebas de contrato/Oracle real. No se modifica ninguno aquí. No mezclar automáticamente las líneas `SIGIP_*` y relacional ni editar una migración ya aplicada.

## 6. Respaldo, recuperación y ensayo obligatorios antes de aplicar

La BD **no está vacía**. DBA debe generar un respaldo consistente del esquema completo (datos, DDL, constraints, índices, secuencias, vistas y grants) con mecanismo institucional, por ejemplo Data Pump a SCN consistente cuando sea aplicable. El respaldo contendrá potencial información personal de 204 funcionarios: acceso restringido, cifrado/retención y destino aprobados; no adjuntarlo a Git, logs públicos ni documentos de revisión. No poner contraseñas en comandos o archivos versionados.

Conservar definición original de `V_CARGA_FUNCIONARIOS`, valores/propiedades de identidades, inventario de restricciones, objetos y grants, conteos y hash de scripts/export. Restaurar primero en una copia autorizada con dueño propio: revisar que las FKs y dependencias de la vista apunten a sus objetos locales, que no haya DB links/sinónimos al origen y que la línea base de los prechecks coincida. No introducir cambios en maestros para satisfacerlos. Si el import cambia legítimamente la estructura fuera de lo admitido, registrar la diferencia y revisar el diseño; no desactivar guardas para continuar.

El ensayo futuro requiere ausencia de escritores en la copia y confirmación DBA de aislamiento y consumidores; este servidor sigue usando SQLite y no resuelve por sí solo el aislamiento de Oracle. No se presume acceso suficiente a toda la base por el nombre del usuario. El usuario dueño de la copia debe disponer de los permisos/cuota necesarios para crear tablas/identidades/índices y ampliar su tabla; si se necesita recompilar la vista, también debe poder hacerlo. No conceder DBA por comodidad.

**Recuperación de esta expansión:** el DDL confirma implícitamente antes/después; `ROLLBACK` no retira columnas/tablas/constraints agregadas. La vista y las columnas heredadas no se eliminan y no hay que recrearlas como paso normal. Ante fallo, detener el ensayo, mantener escritores aislados, inventariar la expansión parcial y el registro técnico, y conservar evidencia. Restaurar el respaldo previo en una copia limpia mediante el procedimiento DBA probado, cotejando las 28 tablas originales, sus conteos, vista, columnas, constraints e índices. No borrar tablas nuevas ni reintentar a ciegas: un fallo puede dejar objetos confirmados sin registro de éxito. Si hubo actividad posterior, preservarla y conciliarla antes de cualquier restauración. No se entrega un `down.sql` destructivo. El origen y el servicio SQLite permanecen fuera del ensayo.

### Plan concreto de ensayo, aún no ejecutado

1. DBA autoriza una copia aislada con nombre de esquema explícito, completa inventario de consumidores y documenta el respaldo/restore. Proteger los datos de funcionarios; no exportar filas a este documento. Obtener el diccionario original o registrar formalmente su ausencia y la revisión contra metadatos/contrato.
2. Restaurar y comprobar inventario base, dependencias locales y conteos; detener escritores. Revisar el diff y el hash del script **corregido**, no reutilizar el de una versión anterior. Verificar permisos/cuota y sesión autenticada como dueño de la copia.
3. En un ensayo autorizado, suministrar los cinco argumentos documentados y conservar resultado y postchecks. Esperado: tres tablas nuevas vacías antes del registro; un registro técnico después; tres columnas anulables añadidas; vista, nueve columnas y maestros intactos. El SQL no hace backfill ni habilita el adaptador.
4. En copias desechables separadas, probar que fallan antes del DDL identidad/confirmaciones/hash incorrectos, línea base distinta, objetos destino existentes o filas operativas. Mantener la guarda de vacío; cualquier fixture técnico requiere autorización propia. No usar datos personales para pruebas negativas.
5. Tras expansión, con fixtures técnicos autorizados y rollback de DML, probar obligatoriedad de campos de tablas nuevas, unicidad, rechazo de FK entre áreas y versión/revisión inválidas. Probar escrituras heredadas **con lista explícita** omitiendo las columnas nuevas y con NULL explícito; comprobar que la revisión omitida recibe 1. Inventariar y ensayar aparte escritores posicionales, `SELECT *` y herramientas de carga: no prometer su compatibilidad por el solo éxito de DDL.
6. Probar recuperación desde respaldo en otra copia, y contrastar esquema/conteos originales. Registrar límites y decisiones antes de plantear un incremento de transición/contracción. Ningún éxito de este ensayo activa Oracle en el servicio ni habilita identidades sintéticas.

Fuentes técnicas primarias: [Oracle 19c ALTER TABLE](https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/ALTER-TABLE.html), para adición de columnas/defaults; [integridad](https://docs.oracle.com/en/database/oracle/oracle-database/19/adfns/data-integrity.html), para la diferencia entre default y obligatoriedad; [ALL_VIEWS](https://docs.oracle.com/en/database/oracle/oracle-database/19/refrn/ALL_VIEWS.html), para el límite de `TEXT_VC`; y [DDL](https://docs.oracle.com/en/database/oracle/oracle-database/19/tdddg/data-definition-language-ddl-statements.html), para confirmaciones implícitas y límites de rollback. No sustituyen compilar/ensayar el SQL en una copia autorizada.

## 7. Validación realizada y pendientes

Realizado anteriormente: mapeo, búsqueda de fuente original y diagnóstico de conteos/dependencias/definición de vista. En esta corrección se reutiliza esa evidencia, sin nuevas consultas Oracle: SQL de expansión, esquema parametrizado, restricciones transitorias, firmas de preservación y plan de ensayo/recuperación. Revisión estática de nombres/relaciones y diff; no se ejecutó SQL del archivo ni se validó su compilación real. No se repitió la suite funcional, que no certificaría un DDL nunca aplicado.

Sólo se modifican este documento y el script 001, ambos aún no aplicados. Los demás cambios pendientes y el staging se preservan y se contrastan por huellas; `.env`, `.env.oracle`, el servicio y SQLite no se modifican. No se crean usuarios, reglas, roles ni asignaciones.

**Requisitos pendientes para ensayar:** copia aislada autorizada y dueño explícito; revisión DBA de consumidores, permisos/cuota y metadatos; diccionario original o ausencia registrada; respaldo con restauración comprobada; escritores detenidos y hash actual del script. Luego ejecución de ensayo autorizada, postchecks, pruebas de compatibilidad/negativas y recuperación descritas arriba. **Antes de activar:** repositorio relacional validado, datos conciliados, obligatoriedad de columnas nuevas y resolución de restricciones heredadas/estructuras faltantes en incrementos posteriores. La retirada de la vista/nueve columnas y el CHECK de cinco son asuntos posteriores, no aplicados ni reglas aprobadas. Tras esta revisión no se inicia otra fase.

## 8. Infraestructura ejecutable y repositorio de CASOS

Bloque posterior D técnico autorizado: se añaden ejecutor, unidad de trabajo, repositorio y pruebas, sin modificar el SQL 001 ni su hash. No se implementan solicitudes, asignaciones, interfaz ni endpoints. El servicio continúa en SQLite. Las limitaciones históricas de secciones anteriores sobre ausencia de ejecutor/repositorio de CASOS quedan sustituidas por esta sección; las condiciones de activación completa se conservan.

### Configuración independiente y controles

No se detectó SQL*Plus ni SQLcl. El ejecutor utiliza el `oracledb` existente. Configuración de ejemplo sin secretos: `deploy/linux/oracle-rehearsal.env.example`; copiar fuera del repositorio con modo 600. No se crea automáticamente una configuración activa ni se copia `.env.oracle`.

`SIGIP_ORACLE_REHEARSAL_ENV` debe señalar el archivo privado independiente. Se carga a un objeto vacío, sin heredar variables del servicio. Se rechazan `.env`, `.env.oracle`, SYS, SYSTEM y **USRADMINBD**, incluso si las credenciales funcionan. `ORACLE_USER` debe coincidir con `ORACLE_REHEARSAL_SCHEMA`; el driver no cambia CURRENT_SCHEMA. No se codifican IDs numéricos de áreas: se consultan por `AREAS.CODIGO`, sin inventar equivalencias entre nombres de área.

Debe proporcionar autorización DBA, evidencia de respaldo y evidencia de restauración como **rutas absolutas a archivos no vacíos**, distintas del archivo de configuración; se registra el SHA-256 de cada evidencia, sin imprimir contenidos. La lectura/hash no certifica autenticidad ni suficiencia: las confirmaciones `ORACLE_REHEARSAL_ISOLATED=true` y `ORACLE_REHEARSAL_WRITERS_STOPPED=true` deben proceder de revisión real del operador/DBA. El ejemplo las deja falsas y los demás campos vacíos. `ORACLE_ALLOW_EXISTING_SCHEMA`, `ORACLE_SEED_DEMO` y `ENABLE_DEMO_ACCOUNTS` deben ser explícitamente falsos. No se habilitan identidades sintéticas institucionales.

Además se comprueban identidad de sesión/esquema real, privilegio efectivo CREATE TABLE y cuota disponible en tablespace por defecto o UNLIMITED TABLESPACE, y ausencia de dependencias visibles al usuario de origen. La cuota libre no garantiza capacidad para cualquier volumen: DBA debe confirmar permisos de las demás operaciones y espacio del ensayo. Se mantienen íntegramente los prechecks del SQL 001, incluidos línea base y vacío transaccional; no se ignoran diferencias para obtener éxito.

### Ejecución reproducible, sólo después de habilitar la copia

Desde `backend`, con Node 24 y dependencias instaladas:

```bash
sha256sum src/infrastructure/persistence/oracle/evolution/001-caso-solicitud-item.sql
# Registrar ese hash exacto en ORACLE_REHEARSAL_SQL_SHA256 del archivo privado.
export SIGIP_ORACLE_REHEARSAL_ENV=/ruta/privada/copia.env
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js preflight /ruta/privada/preflight-UNICO.jsonl
# Sólo tras autorización y preflight exitoso:
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js apply /ruta/privada/apply-UNICO.jsonl
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js postcheck /ruta/privada/postcheck-UNICO.jsonl
```

Las rutas de informe deben ser absolutas, externas al repositorio y nuevas: creación exclusiva, modo 600, JSONL sincronizado a disco. Un inicio sin registro final exige investigación, no reejecución. Las referencias de evidencias no deben contener contraseñas. Consola muestra sólo estado/códigos y resultado resumido; no mensajes completos del driver, credenciales ni cadena de conexión.

El ejecutor lee los bytes una vez, calcula SHA-256 antes de conectar y exige coincidencia con configuración. Convierte **únicamente este formato conocido**: elimina las directivas SQL*Plus admitidas y el separador final; mantiene un solo bloque PL/SQL íntegro, sin dividir por `;`. Reemplaza las cinco sustituciones por binds, nunca interpolación de datos. Rechaza directivas/layout desconocidos. El hash identifica los bytes exactos de origen del bloque enviado, incluidos saltos de línea; cualquier edición exige actualizarlo tras revisión.

`preflight` usa las mismas declaraciones y todos los prechecks del bloque, con RETURN antes del primer DDL. No inicializa repositorios. `apply` vuelve a comprobar el estado, ejecuta preflight y luego el bloque original completo, que repite las guardas, coteja metadatos/conteos/vista originales y sólo al final registra evolución y hash. `postcheck` separado verifica registro/hash, tres tablas y columnas nuevas, FKs, objetos, índices y restricciones válidos; **la conservación de origen se acredita por las comparaciones del bloque durante apply**, no por reconstruir un baseline histórico en una nueva sesión.

Si detecta tablas/columnas destino parciales o hash distinto, rechaza ejecución; si ya está aplicado, no lo repite. Tras fallo intenta registrar estado observado mediante otra conexión, o UNKNOWN si no puede comprobarlo. Un error de DDL puede dejar objetos confirmados sin ledger: aislar copia, conservar informes y recuperar según sección 6. Un rollback de la conexión no revierte DDL. No hay retry automático ni bypass del migrador anterior.

### Repositorio y semántica transaccional

`oracle/relational/cases.js` exporta `oracleUnitOfWork(pool, config, callback)` y `RelationalCases`. Reutiliza pool/conexión con zona UTC; una conexión por unidad de trabajo, commit sólo tras callback exitoso, rollback pendiente y close también ante error. Consultas específicas de CASOS, sin caché ni agregado JSON. No abre/inicializa el esquema, ejecuta migraciones o modifica maestros.

Operaciones: `create`, `createOrReuse`, `findByIdentity`, `findByPublicKey`. Identidad natural: código de área resuelto por catálogo activo, tipo y texto de identificador. Valida SPOA textual de 21 dígitos con la misma invariante del validador de radicación existente (éste es interno y no exportado); no introduce patrones de radicado ni asume una correspondencia tipo–área no configurada. Devuelve PK como texto y clave pública estable; fechas UTC con zona, presentación Bogotá fuera del repositorio.

La identidad Oracle genera PK; UNIQUE controla carreras. Tras ORA-00001, consulta por clave pública e identidad natural en READ COMMITTED: una clave pública usada por otra identidad produce `CASE_PUBLIC_KEY_CONFLICT`; `create` sobre identidad ya existente produce `CASE_IDENTITY_CONFLICT`; `createOrReuse` devuelve el ganador y su clave estable aunque el reintento proponga otra clave. No usa COUNT, MAX+1 ni cambia un caso para resolver el conflicto. Un fallo de commit con resultado desconocido requiere consultar por clave/identidad desde otra conexión antes de decidir; no se promete que todo error de red signifique rollback confirmado.

Uso técnico, aún sin endpoint:

```js
const row = await oracleUnitOfWork(pool, config.oracle, (cases) =>
  cases.createOrReuse({
    areaCode: "INV", identifierType: "SPOA",
    identifier: "000000000000000000001", publicKey: "SIGIP_TEST_identificador-unico"
  })
);
```

Ese ejemplo es sintético y sólo puede escribirse en la copia autorizada. No debe ejecutarse sobre USRADMINBD ni reutilizar datos de funcionarios.

### Pruebas y evidencia del bloque

```bash
# Contrato/dobles y prueba real omitida por defecto:
node --test test/oracle/rehearsal.test.js test/oracle/relational-cases.test.js test/oracle/relational-live.test.js
# Sólo después de aplicar/validar 001 en la copia autorizada:
SIGIP_ORACLE_REHEARSAL_LIVE=true node --test test/oracle/relational-live.test.js
# Regresión de cierre:
npm run check
```

Los dobles cubren preflight sin DDL, hash/layout/binds, rechazo previo y estado parcial, aplicación/postcheck y no reaplicación; CASOS cubre commit/nueva conexión, reintento, concurrencia, áreas, ceros/SPOA, conflictos de clave y liberación ante rollback/fallo al confirmar. El doble implementa serialización controlada; **no interpreta ni compila SQL Oracle**.

La prueba real separada verifica identidad/copia/ledger y permisos antes de escribir; ensaya rechazo con una confirmación deliberadamente inválida antes del DDL y coteja conteo de objetos. Luego prueba persistencia tras cerrar/reabrir pool, carrera con dos conexiones, reutilización, áreas y rollback. Usa claves `SIGIP_TEST_*` y SPOA sintéticos aleatorios; deja marcas técnicas en CASOS para auditoría, sin DELETE, semillas ni cambios de funcionarios. Las áreas `INV` y `VIC` deben existir en el catálogo clonado; si no, se revisa la copia, no se precargan por comodidad. La aplicación de 001 y las comparaciones originales requieren el informe de apply además del resultado de pruebas.

**Estado real de este bloque:** código preparado y pruebas de contrato ejecutadas; ensayo Oracle real bloqueado. No se recibió archivo independiente ni se identificó una copia habilitada con usuario, credenciales, autorización y respaldo/restauración. Se ejecutó el CLI sin configuración de ensayo y rechazó antes de conectar con `REHEARSAL_SEPARATE_CONFIG_REQUIRED`; evidencia en `/tmp/sigip-oracle-rehearsal-blocked.jsonl`. No se escribió en USRADMINBD ni se aplicó 001. Los resultados de la regresión de cierre se informan al entregar; no se equiparan a validación real.

Resultados ejecutados de cierre: `npm run check` aprobó lint, formato y **116 pruebas backend**, con **dos Oracle reales omitidas** (adaptador anterior y línea relacional). Después se añadió una prueba adicional de archivos de evidencia/configuración; la ejecución afectada de `rehearsal.test.js` aprobó **6/6**, sin repetir toda la regresión. La suite afectada previa de ejecutor/CASOS aprobó 10 pruebas y omitió la real. `git diff --check` correcto; `/api/ready` sigue `sqlite-transactional` y systemd `active`. No se aplicó ninguna sentencia del incremento 001, cuyo archivo se preservó byte a byte. Ningún resultado con doble certifica DDL, bloqueo o persistencia Oracle reales.

### Checkpoint y disponibilidad del ensayo

Revisión de cierre: se revisaron staging, diferencias de trabajo y archivos nuevos, sin incluir credenciales, informes privados ni el diccionario con datos personales. La regresión completa de checkpoint (`npm run check`) aprobó lint, formato y **117 pruebas**, con las dos pruebas Oracle reales omitidas; actualiza el conteo anterior tras la prueba adicional de configuración. El servicio se comprobó `active` y `/api/ready` sigue declarando SQLite. SHA-256 actual del SQL 001: `2cffc4484b89d748ac4f8c8ea22573dda7fe4022a4624f27fc1ecdfe09427e69`.

No se recibió una configuración independiente de copia, no está definida `SIGIP_ORACLE_REHEARSAL_ENV` y la búsqueda de archivos de ensayo sólo identificó código, pruebas y ejemplo. Esto no demuestra que no exista una copia en infraestructura externa: falta identificarla y autorizarla. La invocación de cierre del CLI en modo `preflight` volvió a rechazar antes de crear el pool con `REHEARSAL_SEPARATE_CONFIG_REQUIRED`; informe privado nuevo bajo `/tmp/sigip-checkpoint-preflight-*.jsonl`. No se ejecutaron preflight SQL, apply, postcheck ni pruebas reales. No se usaron `.env.oracle` o USRADMINBD como sustitutos.

Dependencias del checkpoint: inspección es una herramienta independiente; evolución 001 y su mapeo explican la línea nueva; ejecutor/configuración dependen del módulo relacional para errores y del archivo SQL para el bloque/hash; CASOS y pruebas utilizan conexión/pool existentes. SQL, ejecutor, CASOS, pruebas y guías se conservan juntos para que el checkpoint sea recuperable. No se ejecutó ni activó otra fase.

## 9. Aplicación real en desarrollo autorizado

### Decisión técnica vigente

El usuario confirmó expresamente que **USRADMINBD es el esquema de desarrollo**, autorizó aplicar la expansión, descartó como requisitos de este bloque una nueva copia/aprobación DBA y **difirió el respaldo hasta disponer de la primera versión**. Es autorización técnica de desarrollo: no ratifica reglas P, plazos, coberturas, roles o el CHECK de cinco ampliaciones. No habilita la API completa ni identidades sintéticas institucionales. Se conservan maestros, vista y columnas heredadas.

Se mantiene la modalidad `isolated-copy` con sus evidencias y controles anteriores. Se añade `ORACLE_REHEARSAL_MODE=development` con identidad/esquema configurados, rechazo de SYS/SYSTEM y autorización `USER_AUTHORIZED_DEVELOPMENT_001`, política `deferred-by-user` y revisión de actividad explícitas. Sólo esa modalidad permite USRADMINBD. No requiere ni inventa archivos de respaldo/restauración. El ejemplo `deploy/linux/oracle-development.env.example` deja las confirmaciones sin activar; el ejemplo de copia declara explícitamente `isolated-copy`.

El SQL admite dos conjuntos coherentes de parámetros: copia aislada con evidencia real, o `DESARROLLO_AUTORIZADO_USUARIO / RESPALDO_DIFERIDO_USUARIO / SIN_ACTIVIDAD_TRANSACCIONAL_OBSERVADA`. No presenta el último como un bloqueo global de sesiones. Se ajustó **antes** de aplicar porque el estado real era BASELINE sin tablas/columnas destino; desde su registro en Oracle, el archivo aplicado no se vuelve a modificar. Cualquier cambio estructural futuro exige otro incremento.

### Preparación y límites observados

Git estaba limpio, HEAD `b7fef7e`. Se reutilizaron el mapeo 37, este diseño y el diccionario original contrastado. Se obtuvo un inventario privado de metadatos y conteos antes de modificar archivos. Oracle 19.23.0.0.0, usuario y esquema efectivos USRADMINBD; 28 tablas, 192 columnas de tablas más 7 de vista, 219 restricciones, 52 índices, 24 secuencias. Tablas transaccionales afectadas vacías; 204 funcionarios y maestros con los conteos descritos en sección 2.

Permisos efectivos: existe `CREATE ANY TABLE` (no el específico `CREATE TABLE`); la comprobación reconoce cualquiera de ambos sin conceder privilegios nuevos. Tablespace por defecto DATOS con cuota `MAX_BYTES=-1`, sin necesidad de `UNLIMITED TABLESPACE` global. Las tres dependencias de `V_CARGA_FUNCIONARIOS` son referencias internas legítimas: el verificador no las rechaza por apuntar al propio USRADMINBD. Una copia que apunte al origen sigue siendo rechazada; prechecks SQL mantienen revisión de dependencias/FKs externas visibles, grants, sinónimos, jobs y objetos.

No se dispone de SELECT sobre V$SESSION/V$TRANSACTION (`ORA-00942`): no se certifica ausencia de todas las sesiones externas. Los conteos de las once tablas operativas fueron cero, no se detectó actividad persistida inesperada, el servicio SIGIP siguió en SQLite y el bloque vuelve a comprobar esos conteos antes de DDL. Esta evidencia fundamenta `ACTIVITY_CHECKED`; no se afirmó falsamente que otro administrador detuvo escritores.

Las credenciales existentes se leyeron sin imprimirlas; se creó una configuración privada independiente en `~/.local/state/sigip-development-001/development.env` (600), comprobando su correspondencia, sin sobrescribir `.env` ni `.env.oracle`. Conserva `ORACLE_ALLOW_EXISTING_SCHEMA=false`, `ORACLE_SEED_DEMO=false`, `ENABLE_DEMO_ACCOUNTS=false`. No se usó `activate-oracle.sh`, el migrador `SIGIP_*` ni inicializadores.

### Ejecución y hash aplicado

SHA-256 de los bytes SQL ejecutados y del registro Oracle:

```text
c1ed4a5216e22bdc1c339b71199efc270bc13c9a0aa0b29e657db016e12dc576
```

Comandos ejecutados desde `backend` (la aplicación ya está hecha; **no repetir apply**):

```bash
export SIGIP_ORACLE_REHEARSAL_ENV=/home/RMTDEV/.local/state/sigip-development-001/development.env
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js preflight /home/RMTDEV/.local/state/sigip-development-001/preflight.jsonl
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js apply /home/RMTDEV/.local/state/sigip-development-001/apply.jsonl
node src/infrastructure/persistence/oracle/evolution/rehearsal-cli.js postcheck /home/RMTDEV/.local/state/sigip-development-001/postcheck.jsonl
SIGIP_ORACLE_REHEARSAL_LIVE=true node --test test/oracle/relational-live.test.js
npm run check
```

Resultados: `PREFLIGHT_OK`, **apply ejecutado una sola vez**, `APPLIED`, postcheck `APPLIED`. No hubo fallo DDL ni estado parcial. `EVOLUCIONES_NUCLEO` contiene una fila `001-caso-solicitud-item` con ese hash. No se reejecutó el bloque completo tras su aplicación.

Objetos agregados: tablas `CASOS`, `ITEMS_SOLICITUD`, `EVOLUCIONES_NUCLEO`; tres columnas anulables en SOLICITUDES; claves y FKs compuestas, CHECKs nuevos, índices e identidades del script. Total posterior: **31 tablas, 260 restricciones, 64 índices y 26 secuencias**. No se retiró ninguna estructura heredada ni se modificó el CHECK de cinco. CASOS e ITEMS_SOLICITUD estaban vacías al terminar la expansión.

### Conservación y pruebas reales

Se compararon inventarios antes/después mediante multiconjuntos de metadatos (no claves ambiguas con POSITION nulo): todas las columnas originales, restricciones y sus columnas, índices y sus columnas, secuencias y definición de vista inspeccionadas permanecen. Las 28 tablas originales conservaron exactamente sus conteos, tanto tras apply como después de las pruebas. Los 204 funcionarios no se consultaron por persona ni se modificaron; el script sólo hizo DDL aditivo y registro de evolución, y los tests sólo escribieron en CASOS. Esto acredita conteos/metadatos y alcance de escrituras, no un respaldo ni una huella de cada dato personal.

La prueba real pasó en tres ejecuciones; la última añadió comprobación explícita de conflicto en `create` y `pool.connectionsInUse === 0` tras conflictos, rollback y validación fallida. Cada ejecución conservó tres marcas técnicas para auditoría: **CASOS tiene 9 registros, todos con prefijo público SIGIP_TEST_**, ITEMS_SOLICITUD sigue con 0 y EVOLUCIONES_NUCLEO con 1. No hubo DELETE ni reutilización de funcionarios. Ningún caso de la transacción abortada quedó confirmado.

Se verificaron contra Oracle real: creación/consulta, nueva conexión y cierre/reapertura del pool con persistencia, reutilización idempotente, dos conexiones concurrentes sobre la misma identidad, separación entre áreas, ceros iniciales/SPOA inválido, conflictos de clave pública e identidad, rollback de unidad fallida y devolución de conexiones. Una confirmación inválida rechazó el bloque antes del DDL y el conteo de objetos no cambió.

Pruebas afectadas con dobles: **13 aprobadas**. Regresión de cierre: lint y formato aprobados, **119 pruebas backend aprobadas, 2 omitidas por sus flags**. Esas omisiones en la suite general no borran la ejecución explícita exitosa de la prueba relacional real; la prueba real del adaptador antiguo SIGIP_* permanece omitida y no validada. No se atribuye a este bloque la normalización o activación de todos los módulos.

Informes y configuración privados bajo `~/.local/state/sigip-development-001/`: inventarios `before.json`, `after-apply.json`, `after-tests.json`, comparaciones, ledger/conteo de CASOS, preflight/apply/postcheck JSONL y logs de pruebas/regresión. No se incorporan a Git ni contienen filas personales de maestros. **No son respaldo.** No existe evidencia de recuperación/restauración realizada en este bloque: se difirió por decisión del usuario. Ante un futuro fallo parcial se debe detener, conservar inventario y actividad y definir recuperación con el estado real; no prometer rollback de DDL ni una restauración inexistente.

El servicio queda activo en SQLite con su configuración intacta. Pendientes reales: respaldo/recuperación en la primera versión según decisión del usuario; mapeo y versiones del resto del contrato, validación de carga y posteriores incrementos. Esta aplicación sólo verifica expansión y CASOS; solicitudes, asignaciones, SSO e interfaz quedan fuera del bloque.
