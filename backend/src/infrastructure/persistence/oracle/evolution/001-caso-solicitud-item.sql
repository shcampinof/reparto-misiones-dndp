-- EXPANSION 001. Oracle 19c; revisar docs/sigip/38 antes de ejecutar.
-- Línea de evolución del esquema existente; NO pertenece a oracle:migrate.
-- SQL*Plus/SQLcl, sesión dedicada sin DML pendiente. Cinco argumentos obligatorios:
-- 1 esquema DESTINO; 2 COPIA_DESARROLLO_AISLADA_REVISADA o DESARROLLO_AUTORIZADO_USUARIO;
-- 3 RESPALDO_RESTAURADO_VERIFICADO o RESPALDO_DIFERIDO_USUARIO (sólo desarrollo);
-- 4 ESCRITORES_DETENIDOS o SIN_ACTIVIDAD_TRANSACCIONAL_OBSERVADA (desarrollo);
-- 5 SHA-256 del archivo, calculado fuera de Oracle.
-- Copia: evidencia DBA. Desarrollo: autorización técnica explícita del usuario.
-- No confundir respaldo diferido con respaldo realizado ni observación con bloqueo global.
-- DDL tiene COMMIT implícito. ROLLBACK NO revierte DDL ni garantiza atomicidad.
-- Una falla exige inventariar/restaurar; no reejecutar ni ignorar ORA-00955.
WHENEVER OSERROR EXIT FAILURE ROLLBACK
WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK
SET ECHO OFF
SET VERIFY OFF
SET SERVEROUTPUT ON
SET DEFINE ON

DECLARE
  expected_schema CONSTANT VARCHAR2(128) := UPPER('&1');
  exclusive_review CONSTANT VARCHAR2(80) := '&2';
  backup_review CONSTANT VARCHAR2(80) := '&3';
  maintenance_review CONSTANT VARCHAR2(80) := '&4';
  script_sha CONSTANT VARCHAR2(64) := LOWER('&5');
  TYPE counts_type IS TABLE OF NUMBER INDEX BY VARCHAR2(128);
  TYPE signatures_type IS TABLE OF VARCHAR2(32767) INDEX BY VARCHAR2(300);
  baseline counts_type;
  original_columns signatures_type;
  original_constraints signatures_type;
  original_indexes signatures_type;
  original_index_columns signatures_type;
  view_text VARCHAR2(4000);
  view_length NUMBER;
  current_view_text VARCHAR2(4000);
  current_view_length NUMBER;
  seen NUMBER;
  signature VARCHAR2(32767);
  metadata_key VARCHAR2(300);
  table_name VARCHAR2(128);
  n NUMBER;
  operation_tables CONSTANT VARCHAR2(1000) :=
    ',SOLICITUDES,SOLICITUD_VICTIMAS,ANEXOS,HISTORIAL_ESTADOS,ALERTAS,' ||
    'IMPROCEDENCIAS,LIQUIDACIONES,OBSERVACIONES,REPORTES_PROBLEMA,' ||
    'BRIGADAS,BRIGADA_ATENCIONES,';
  expected_tables CONSTANT VARCHAR2(2000) :=
    ',ALERTAS,ANEXOS,AREAS,BRIGADAS,BRIGADA_ATENCIONES,DEFENSORES,DELITOS,' ||
    'ESPECIALIDADES,ESPECIALIDAD_DETALLE,ESTADOS,ESTADO_AREA,FORMATOS,' ||
    'FUNCIONARIOS,FUNCIONARIO_COBERTURA,FUNCIONARIO_ESPECIALIDAD,FUNCIONARIO_LEY,' ||
    'HECHOS_VICTIMIZANTES,HISTORIAL_ESTADOS,IMPROCEDENCIAS,LEYES,LIQUIDACIONES,' ||
    'OBSERVACIONES,REGIONALES,REPORTES_PROBLEMA,ROLES,ROL_AREA,SOLICITUDES,SOLICITUD_VICTIMAS,';
  PROCEDURE require_zero(value NUMBER, reason VARCHAR2) IS
  BEGIN
    IF value <> 0 THEN RAISE_APPLICATION_ERROR(-20038, reason); END IF;
  END;
  PROCEDURE ddl(sql_text VARCHAR2) IS
  BEGIN
    EXECUTE IMMEDIATE sql_text;
  END;
  -- Capturar antes y comparar después, incluso con nombres SYS_* remapeados
  -- por el import. No depender del nombre original SYS_C007877.
  PROCEDURE verify_original_metadata(capture BOOLEAN) IS
  BEGIN
    seen := 0;
    FOR c IN (SELECT TABLE_NAME,COLUMN_NAME,DATA_TYPE,DATA_LENGTH,DATA_PRECISION,
        DATA_SCALE,CHAR_LENGTH,CHAR_USED,NULLABLE,COLUMN_ID,IDENTITY_COLUMN
        FROM USER_TAB_COLUMNS ORDER BY TABLE_NAME,COLUMN_ID) LOOP
      IF baseline.EXISTS(c.TABLE_NAME) THEN
        metadata_key := c.TABLE_NAME || '.' || c.COLUMN_NAME;
        signature := c.DATA_TYPE || '|' || c.DATA_LENGTH || '|' || c.DATA_PRECISION || '|' ||
          c.DATA_SCALE || '|' || c.CHAR_LENGTH || '|' || c.CHAR_USED || '|' ||
          c.NULLABLE || '|' || c.COLUMN_ID || '|' || c.IDENTITY_COLUMN;
        IF capture THEN original_columns(metadata_key) := signature;
        ELSIF original_columns.EXISTS(metadata_key) THEN
          seen := seen+1;
          IF original_columns(metadata_key) <> signature THEN
            RAISE_APPLICATION_ERROR(-20038, 'Columna original alterada: ' || metadata_key);
          END IF;
        ELSIF c.TABLE_NAME <> 'SOLICITUDES' OR c.COLUMN_NAME NOT IN ('CASO_ID','CLAVE_PUBLICA','REVISION') THEN
          RAISE_APPLICATION_ERROR(-20038, 'Columna original inesperada: ' || metadata_key);
        END IF;
      END IF;
    END LOOP;
    IF NOT capture AND seen <> original_columns.COUNT THEN
      RAISE_APPLICATION_ERROR(-20038, 'Faltan columnas originales');
    END IF;
    seen := 0;
    FOR c IN (SELECT CONSTRAINT_NAME,TABLE_NAME,CONSTRAINT_TYPE,STATUS,VALIDATED,
        R_OWNER,R_CONSTRAINT_NAME,DELETE_RULE,DEFERRABLE,DEFERRED,SEARCH_CONDITION_VC
        FROM USER_CONSTRAINTS) LOOP
      signature := c.TABLE_NAME || '|' || c.CONSTRAINT_TYPE || '|' || c.STATUS || '|' ||
        c.VALIDATED || '|' || c.R_OWNER || '|' || c.R_CONSTRAINT_NAME || '|' ||
        c.DELETE_RULE || '|' || c.DEFERRABLE || '|' || c.DEFERRED || '|' || c.SEARCH_CONDITION_VC;
      IF capture THEN original_constraints(c.CONSTRAINT_NAME) := signature;
      ELSIF original_constraints.EXISTS(c.CONSTRAINT_NAME) THEN
        seen := seen+1;
        IF original_constraints(c.CONSTRAINT_NAME) <> signature THEN
          RAISE_APPLICATION_ERROR(-20038, 'Restriccion original alterada: ' || c.CONSTRAINT_NAME);
        END IF;
      END IF;
    END LOOP;
    IF NOT capture AND seen <> original_constraints.COUNT THEN
      RAISE_APPLICATION_ERROR(-20038, 'Faltan restricciones originales');
    END IF;
    seen := 0;
    FOR i IN (SELECT INDEX_NAME,TABLE_NAME,INDEX_TYPE,UNIQUENESS,STATUS FROM USER_INDEXES) LOOP
      signature := i.TABLE_NAME || '|' || i.INDEX_TYPE || '|' || i.UNIQUENESS || '|' || i.STATUS;
      IF capture THEN original_indexes(i.INDEX_NAME) := signature;
      ELSIF original_indexes.EXISTS(i.INDEX_NAME) THEN
        seen := seen+1;
        IF original_indexes(i.INDEX_NAME) <> signature THEN
          RAISE_APPLICATION_ERROR(-20038, 'Indice original alterado: ' || i.INDEX_NAME);
        END IF;
      END IF;
    END LOOP;
    IF NOT capture AND seen <> original_indexes.COUNT THEN
      RAISE_APPLICATION_ERROR(-20038, 'Faltan indices originales');
    END IF;
    seen := 0;
    FOR i IN (SELECT INDEX_NAME,TABLE_NAME,COLUMN_NAME,COLUMN_POSITION,DESCEND FROM USER_IND_COLUMNS) LOOP
      metadata_key := i.INDEX_NAME || '.' || i.COLUMN_POSITION;
      signature := i.TABLE_NAME || '|' || i.COLUMN_NAME || '|' || i.DESCEND;
      IF capture THEN original_index_columns(metadata_key) := signature;
      ELSIF original_index_columns.EXISTS(metadata_key) THEN
        seen := seen+1;
        IF original_index_columns(metadata_key) <> signature THEN
          RAISE_APPLICATION_ERROR(-20038, 'Columna de indice original alterada');
        END IF;
      END IF;
    END LOOP;
    IF NOT capture AND seen <> original_index_columns.COUNT THEN
      RAISE_APPLICATION_ERROR(-20038, 'Faltan columnas de indices originales');
    END IF;
  END;
BEGIN
  -- Todas las verificaciones previas se completan ANTES del primer DDL.
  IF expected_schema IS NULL OR NOT REGEXP_LIKE(expected_schema,'^[A-Z][A-Z0-9_$#]{0,127}$')
     OR expected_schema IN ('SYS','SYSTEM')
     OR SYS_CONTEXT('USERENV','SESSION_USER') <> expected_schema
     OR SYS_CONTEXT('USERENV','CURRENT_SCHEMA') <> expected_schema THEN
    RAISE_APPLICATION_ERROR(-20038, 'Usuario/esquema no coincide con el destino de ensayo autorizado');
  END IF;
  IF exclusive_review = 'DESARROLLO_AUTORIZADO_USUARIO' THEN
    IF NVL(backup_review,'FALTA') <> 'RESPALDO_DIFERIDO_USUARIO'
       OR NVL(maintenance_review,'FALTA') <> 'SIN_ACTIVIDAD_TRANSACCIONAL_OBSERVADA' THEN
      RAISE_APPLICATION_ERROR(-20038, 'Falta decision explicita de desarrollo/respaldo diferido/actividad');
    END IF;
  ELSIF exclusive_review = 'COPIA_DESARROLLO_AISLADA_REVISADA' THEN
    IF expected_schema = 'USRADMINBD' OR NVL(backup_review,'FALTA') <> 'RESPALDO_RESTAURADO_VERIFICADO'
       OR NVL(maintenance_review,'FALTA') <> 'ESCRITORES_DETENIDOS' THEN
      RAISE_APPLICATION_ERROR(-20038, 'Copia no valida o sin evidencia de respaldo/aislamiento');
    END IF;
  ELSE
    RAISE_APPLICATION_ERROR(-20038, 'Modalidad no autorizada');
  END IF;
  IF script_sha IS NULL OR NOT REGEXP_LIKE(script_sha, '^[0-9a-f]{64}$') THEN
    RAISE_APPLICATION_ERROR(-20038, 'Falta hash verificado del archivo');
  END IF;
  SELECT COUNT(*) INTO n FROM USER_TABLES;
  IF n <> 28 THEN RAISE_APPLICATION_ERROR(-20038, 'Deriva del inventario de 28 tablas'); END IF;
  SELECT COUNT(*) INTO n FROM USER_TAB_COLUMNS
    WHERE TABLE_NAME IN (SELECT TABLE_NAME FROM USER_TABLES);
  IF n<>192 THEN RAISE_APPLICATION_ERROR(-20038, 'Deriva de las 192 columnas de tablas'); END IF;
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS;
  IF n<>219 THEN RAISE_APPLICATION_ERROR(-20038, 'Deriva de las 219 restricciones'); END IF;
  SELECT COUNT(*) INTO n FROM USER_INDEXES;
  IF n<>52 THEN RAISE_APPLICATION_ERROR(-20038, 'Deriva de los 52 indices'); END IF;
  SELECT COUNT(*) INTO n FROM USER_SEQUENCES;
  IF n<>24 THEN RAISE_APPLICATION_ERROR(-20038, 'Deriva de las 24 secuencias'); END IF;
  SELECT COUNT(*) INTO n FROM USER_OBJECTS
    WHERE OBJECT_NAME IN ('CASOS','ITEMS_SOLICITUD','EVOLUCIONES_NUCLEO',
      'IX_SOL_CASO_AREA','IX_ITEMS_ESTADO_AREA');
  require_zero(n, 'Objetos destino existentes: revisar estado; no es reejecutable');
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS WHERE CONSTRAINT_NAME IN
    ('PK_CASOS','UQ_CASOS_PUBLICA','UQ_CASOS_AREA_ID','UQ_CASOS_IDENT','FK_CASOS_AREA',
     'CK_CASOS_TIPO','CK_CASOS_IDENT','CK_CASOS_SPOA','UQ_SOL_PUBLICA','UQ_SOL_AREA_ID',
     'FK_SOL_CASO_AREA','CK_SOL_REVISION','PK_ITEMS_SOL','UQ_ITEMS_PUBLICA','UQ_ITEMS_NUMERO',
     'FK_ITEMS_SOL_AREA','FK_ITEMS_ESTADO_AREA','CK_ITEMS_NUMERO','CK_ITEMS_SVC_VER',
     'CK_ITEMS_REVISION','CK_ITEMS_SERVICIO','CK_EVOL_SHA');
  require_zero(n, 'Nombres de restricciones destino existentes');
  SELECT COUNT(*) INTO n FROM USER_INDEXES WHERE STATUS<>'VALID';
  require_zero(n, 'Indices previos no validos');
  SELECT COUNT(*) INTO n FROM USER_TRIGGERS;
  require_zero(n, 'Triggers nuevos: revisar antes de evolucionar');
  SELECT COUNT(*) INTO n FROM USER_OBJECTS WHERE STATUS <> 'VALID';
  require_zero(n, 'Objetos invalidos previos');
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS
    WHERE STATUS <> 'ENABLED' OR VALIDATED <> 'VALIDATED';
  require_zero(n, 'Restricciones previas sin habilitar/validar');
  SELECT COUNT(*) INTO n FROM USER_SCHEDULER_JOBS;
  require_zero(n, 'Jobs del usuario requieren revision');
  SELECT COUNT(*) INTO n FROM USER_JOBS;
  require_zero(n, 'Jobs antiguos requieren revision');
  SELECT COUNT(*) INTO n FROM USER_DB_LINKS;
  require_zero(n, 'Enlaces nuevos requieren revision');
  SELECT COUNT(*) INTO n FROM ALL_SYNONYMS WHERE TABLE_OWNER = expected_schema;
  require_zero(n, 'Sinonimos visibles requieren revision');
  SELECT COUNT(*) INTO n FROM USER_TAB_PRIVS_MADE
    WHERE TABLE_NAME IN (SELECT TABLE_NAME FROM USER_TABLES)
       OR TABLE_NAME = 'V_CARGA_FUNCIONARIOS';
  require_zero(n, 'Grants de objetos requieren revision de consumidores');
  SELECT COUNT(*) INTO n FROM ALL_CONSTRAINTS c JOIN ALL_CONSTRAINTS p
    ON c.R_OWNER=p.OWNER AND c.R_CONSTRAINT_NAME=p.CONSTRAINT_NAME
    WHERE c.CONSTRAINT_TYPE='R' AND p.OWNER=expected_schema AND c.OWNER<>expected_schema;
  require_zero(n, 'FK externas visibles requieren revision');
  SELECT COUNT(*) INTO n FROM ALL_DEPENDENCIES
    WHERE REFERENCED_OWNER=expected_schema
      AND REFERENCED_NAME IN ('SOLICITUDES','V_CARGA_FUNCIONARIOS')
      AND NOT (OWNER=expected_schema AND NAME='V_CARGA_FUNCIONARIOS' AND TYPE='VIEW');
  require_zero(n, 'Dependencias adicionales requieren revision');
  SELECT COUNT(*) INTO n FROM USER_VIEWS WHERE VIEW_NAME='V_CARGA_FUNCIONARIOS';
  IF n <> 1 THEN RAISE_APPLICATION_ERROR(-20038, 'Vista heredada distinta de la linea base'); END IF;
  SELECT COUNT(*) INTO n FROM ALL_DEPENDENCIES WHERE OWNER=expected_schema
    AND NAME='V_CARGA_FUNCIONARIOS' AND TYPE='VIEW' AND REFERENCED_OWNER=expected_schema
    AND REFERENCED_TYPE='TABLE' AND REFERENCED_NAME IN ('FUNCIONARIOS','SOLICITUDES','ESTADOS');
  IF n<>3 THEN RAISE_APPLICATION_ERROR(-20038, 'Vista no enlazada a las tres tablas de la copia'); END IF;
  SELECT TEXT_LENGTH,TEXT_VC INTO view_length,view_text FROM USER_VIEWS
    WHERE VIEW_NAME='V_CARGA_FUNCIONARIOS';
  IF view_length > 4000 OR view_text IS NULL THEN
    RAISE_APPLICATION_ERROR(-20038, 'Vista fuera del limite revisable sin truncamiento');
  END IF;
  SELECT COUNT(*) INTO n FROM USER_TAB_COLUMNS
    WHERE TABLE_NAME='SOLICITUDES' AND COLUMN_NAME IN
      ('SPOA','RADICADO','ESPECIALIDAD_ID','ESTADO_ID','FUNCIONARIO_ID',
       'FECHA_ASIGNACION','FECHA_LIMITE','FECHA_ENTREGA','PROGRESO');
  IF n <> 9 THEN RAISE_APPLICATION_ERROR(-20038, 'Columnas heredadas distintas'); END IF;
  SELECT COUNT(*) INTO n FROM USER_TAB_COLUMNS
    WHERE TABLE_NAME='SOLICITUDES' AND COLUMN_NAME IN ('CASO_ID','CLAVE_PUBLICA','REVISION');
  require_zero(n, 'Columnas destino existentes');
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS
    WHERE TABLE_NAME='ESTADO_AREA' AND CONSTRAINT_TYPE='P'
      AND CONSTRAINT_NAME IN (
        SELECT CONSTRAINT_NAME FROM USER_CONS_COLUMNS WHERE TABLE_NAME='ESTADO_AREA'
        GROUP BY CONSTRAINT_NAME
        HAVING LISTAGG(COLUMN_NAME,',') WITHIN GROUP (ORDER BY POSITION)='ESTADO_ID,AREA_ID');
  IF n <> 1 THEN RAISE_APPLICATION_ERROR(-20038, 'Falta PK revisada de ESTADO_AREA'); END IF;
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS WHERE TABLE_NAME='SOLICITUDES'
    AND CONSTRAINT_TYPE='C'
    AND REGEXP_REPLACE(UPPER(SEARCH_CONDITION_VC),'[[:space:]"()]','')='NUMERO_AMPLIACIONBETWEEN0AND5';
  IF n <> 1 THEN RAISE_APPLICATION_ERROR(-20038, 'Falta CHECK heredado de cinco: revisar sin aprobarlo'); END IF;

  FOR t IN (SELECT TABLE_NAME FROM USER_TABLES ORDER BY TABLE_NAME) LOOP
    IF INSTR(expected_tables, ',' || t.TABLE_NAME || ',') = 0 THEN
      RAISE_APPLICATION_ERROR(-20038, 'Tabla ajena a la linea base revisada');
    END IF;
    EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM "' || t.TABLE_NAME || '"' INTO n;
    baseline(t.TABLE_NAME) := n;
    IF INSTR(operation_tables, ',' || t.TABLE_NAME || ',') > 0 THEN
      require_zero(n, 'Datos transaccionales existentes: se requiere plan de backfill separado');
    END IF;
  END LOOP;
  -- Además de contar tablas, exigir los nombres de las once tablas vacías revisadas.
  IF NOT baseline.EXISTS('SOLICITUDES') OR NOT baseline.EXISTS('SOLICITUD_VICTIMAS')
     OR NOT baseline.EXISTS('ANEXOS') OR NOT baseline.EXISTS('HISTORIAL_ESTADOS')
     OR NOT baseline.EXISTS('ALERTAS') OR NOT baseline.EXISTS('IMPROCEDENCIAS')
     OR NOT baseline.EXISTS('LIQUIDACIONES') OR NOT baseline.EXISTS('OBSERVACIONES')
     OR NOT baseline.EXISTS('REPORTES_PROBLEMA') OR NOT baseline.EXISTS('BRIGADAS')
     OR NOT baseline.EXISTS('BRIGADA_ATENCIONES') THEN
    RAISE_APPLICATION_ERROR(-20038, 'Faltan tablas de la linea base');
  END IF;
  verify_original_metadata(TRUE);
  DBMS_OUTPUT.PUT_LINE('Preverificaciones completadas. Comienza DDL no atomico.');

  ddl(q'~CREATE TABLE CASOS (
    CASO_ID NUMBER GENERATED ALWAYS AS IDENTITY,
    CLAVE_PUBLICA VARCHAR2(256 CHAR) NOT NULL,
    AREA_ID NUMBER NOT NULL,
    TIPO_IDENTIFICADOR VARCHAR2(20 CHAR) NOT NULL,
    IDENTIFICADOR VARCHAR2(256 CHAR) NOT NULL,
    CREADO_EN TIMESTAMP(6) WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT PK_CASOS PRIMARY KEY (CASO_ID),
    CONSTRAINT UQ_CASOS_PUBLICA UNIQUE (CLAVE_PUBLICA),
    CONSTRAINT UQ_CASOS_AREA_ID UNIQUE (CASO_ID,AREA_ID),
    CONSTRAINT UQ_CASOS_IDENT UNIQUE (AREA_ID,TIPO_IDENTIFICADOR,IDENTIFICADOR),
    CONSTRAINT FK_CASOS_AREA FOREIGN KEY (AREA_ID) REFERENCES AREAS(AREA_ID),
    CONSTRAINT CK_CASOS_TIPO CHECK (TIPO_IDENTIFICADOR IN ('SPOA','RADICADO')),
    CONSTRAINT CK_CASOS_IDENT CHECK (TRIM(IDENTIFICADOR) IS NOT NULL AND IDENTIFICADOR=TRIM(IDENTIFICADOR)),
    CONSTRAINT CK_CASOS_SPOA CHECK (TIPO_IDENTIFICADOR<>'SPOA' OR REGEXP_LIKE(IDENTIFICADOR,'^[0-9]{21}$'))
  )~');
  -- Transición: NULL permitido para escritores heredados con lista de columnas.
  -- DEFAULT no es DEFAULT ON NULL: NULL explícito permanece permitido.
  -- Obligatoriedad y backfill se harán ANTES de activar el repositorio nuevo.
  ddl('ALTER TABLE SOLICITUDES ADD (CASO_ID NUMBER, CLAVE_PUBLICA VARCHAR2(256 CHAR), REVISION NUMBER DEFAULT 1)');
  ddl('ALTER TABLE SOLICITUDES ADD CONSTRAINT UQ_SOL_PUBLICA UNIQUE (CLAVE_PUBLICA)');
  ddl('ALTER TABLE SOLICITUDES ADD CONSTRAINT UQ_SOL_AREA_ID UNIQUE (SOLICITUD_ID,AREA_ID)');
  ddl('ALTER TABLE SOLICITUDES ADD CONSTRAINT FK_SOL_CASO_AREA FOREIGN KEY (CASO_ID,AREA_ID) REFERENCES CASOS(CASO_ID,AREA_ID)');
  ddl('ALTER TABLE SOLICITUDES ADD CONSTRAINT CK_SOL_REVISION CHECK (REVISION>=1 AND REVISION=TRUNC(REVISION))');
  ddl('CREATE INDEX IX_SOL_CASO_AREA ON SOLICITUDES(CASO_ID,AREA_ID)');

  ddl(q'~CREATE TABLE ITEMS_SOLICITUD (
    ITEM_ID NUMBER GENERATED ALWAYS AS IDENTITY,
    CLAVE_PUBLICA VARCHAR2(256 CHAR) NOT NULL,
    SOLICITUD_ID NUMBER NOT NULL,
    AREA_ID NUMBER NOT NULL,
    NUMERO_ITEM NUMBER NOT NULL,
    SERVICIO_CODIGO VARCHAR2(256 CHAR) NOT NULL,
    SERVICIO_VERSION NUMBER NOT NULL,
    ESTADO_ID NUMBER NOT NULL,
    REVISION NUMBER DEFAULT 1 NOT NULL,
    CREADO_EN TIMESTAMP(6) WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT PK_ITEMS_SOL PRIMARY KEY (ITEM_ID),
    CONSTRAINT UQ_ITEMS_PUBLICA UNIQUE (CLAVE_PUBLICA),
    CONSTRAINT UQ_ITEMS_NUMERO UNIQUE (SOLICITUD_ID,NUMERO_ITEM),
    CONSTRAINT FK_ITEMS_SOL_AREA FOREIGN KEY (SOLICITUD_ID,AREA_ID) REFERENCES SOLICITUDES(SOLICITUD_ID,AREA_ID),
    CONSTRAINT FK_ITEMS_ESTADO_AREA FOREIGN KEY (ESTADO_ID,AREA_ID) REFERENCES ESTADO_AREA(ESTADO_ID,AREA_ID),
    CONSTRAINT CK_ITEMS_NUMERO CHECK (NUMERO_ITEM>=1 AND NUMERO_ITEM=TRUNC(NUMERO_ITEM)),
    CONSTRAINT CK_ITEMS_SVC_VER CHECK (SERVICIO_VERSION>=1 AND SERVICIO_VERSION=TRUNC(SERVICIO_VERSION)),
    CONSTRAINT CK_ITEMS_REVISION CHECK (REVISION>=1 AND REVISION=TRUNC(REVISION)),
    CONSTRAINT CK_ITEMS_SERVICIO CHECK (TRIM(SERVICIO_CODIGO) IS NOT NULL AND SERVICIO_CODIGO=TRIM(SERVICIO_CODIGO))
  )~');
  ddl('CREATE INDEX IX_ITEMS_ESTADO_AREA ON ITEMS_SOLICITUD(ESTADO_ID,AREA_ID)');
  -- UQ_ITEMS_NUMERO ya indexa SOLICITUD_ID; no crear otro índice idéntico por prefijo.

  -- Conservar la vista, columnas, restricciones y datos heredados. Retirada posterior
  -- al repositorio relacional validado; NO son fuentes operativas del modelo nuevo.
  -- Si Oracle invalida la vista al expandir la tabla, sólo recompilar, sin sustituirla.
  SELECT COUNT(*) INTO n FROM USER_OBJECTS
    WHERE OBJECT_NAME='V_CARGA_FUNCIONARIOS' AND OBJECT_TYPE='VIEW' AND STATUS<>'VALID';
  IF n>0 THEN ddl('ALTER VIEW V_CARGA_FUNCIONARIOS COMPILE'); END IF;

  ddl(q'~CREATE TABLE EVOLUCIONES_NUCLEO (
    ID VARCHAR2(80 CHAR) PRIMARY KEY,
    SCRIPT_SHA256 VARCHAR2(64 CHAR) NOT NULL,
    APLICADA_EN TIMESTAMP(6) WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT CK_EVOL_SHA CHECK (REGEXP_LIKE(SCRIPT_SHA256,'^[0-9a-f]{64}$'))
  )~');

  -- Verificaciones posteriores, sin leer información personal.
  table_name := baseline.FIRST;
  WHILE table_name IS NOT NULL LOOP
    EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM "' || table_name || '"' INTO n;
    IF n <> baseline(table_name) THEN
      RAISE_APPLICATION_ERROR(-20038, 'Cambio de conteo en tabla original: ' || table_name);
    END IF;
    table_name := baseline.NEXT(table_name);
  END LOOP;
  EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM CASOS' INTO n;
  require_zero(n, 'CASOS debe quedar vacia');
  EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM ITEMS_SOLICITUD' INTO n;
  require_zero(n, 'ITEMS_SOLICITUD debe quedar vacia');
  SELECT COUNT(*) INTO n FROM USER_TAB_COLUMNS WHERE TABLE_NAME='SOLICITUDES'
    AND COLUMN_NAME IN ('SPOA','RADICADO','ESPECIALIDAD_ID','ESTADO_ID','FUNCIONARIO_ID',
      'FECHA_ASIGNACION','FECHA_LIMITE','FECHA_ENTREGA','PROGRESO');
  IF n<>9 THEN RAISE_APPLICATION_ERROR(-20038, 'Faltan columnas heredadas que deben conservarse'); END IF;
  verify_original_metadata(FALSE);
  SELECT TEXT_LENGTH,TEXT_VC INTO current_view_length,current_view_text FROM USER_VIEWS
    WHERE VIEW_NAME='V_CARGA_FUNCIONARIOS';
  IF current_view_length<>view_length OR current_view_text IS NULL OR current_view_text<>view_text THEN
    RAISE_APPLICATION_ERROR(-20038, 'Definicion de vista heredada alterada');
  END IF;
  SELECT COUNT(*) INTO n FROM USER_TAB_COLUMNS WHERE TABLE_NAME='SOLICITUDES'
    AND COLUMN_NAME IN ('CASO_ID','CLAVE_PUBLICA','REVISION') AND NULLABLE='Y';
  IF n<>3 THEN RAISE_APPLICATION_ERROR(-20038, 'Las tres columnas transitorias deben admitir NULL'); END IF;
  SELECT COUNT(*) INTO n FROM USER_TABLES;
  IF n<>31 THEN RAISE_APPLICATION_ERROR(-20038, 'Se esperaban 28 tablas originales y tres nuevas'); END IF;
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS
    WHERE STATUS<>'ENABLED' OR VALIDATED<>'VALIDATED';
  require_zero(n, 'Restricciones posteriores no validadas');
  SELECT COUNT(*) INTO n FROM USER_OBJECTS WHERE STATUS<>'VALID';
  require_zero(n, 'Objetos posteriores invalidos');
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS
    WHERE CONSTRAINT_NAME IN ('FK_SOL_CASO_AREA','FK_ITEMS_SOL_AREA','FK_ITEMS_ESTADO_AREA')
      AND CONSTRAINT_TYPE='R';
  IF n<>3 THEN RAISE_APPLICATION_ERROR(-20038, 'Faltan relaciones del nucleo'); END IF;
  SELECT COUNT(*) INTO n FROM USER_INDEXES WHERE STATUS<>'VALID';
  require_zero(n, 'Indices posteriores no validos');
  SELECT COUNT(*) INTO n FROM USER_CONSTRAINTS WHERE TABLE_NAME='SOLICITUDES'
    AND CONSTRAINT_TYPE='C'
    AND REGEXP_REPLACE(UPPER(SEARCH_CONDITION_VC),'[[:space:]"()]','')='NUMERO_AMPLIACIONBETWEEN0AND5';
  IF n<>1 THEN RAISE_APPLICATION_ERROR(-20038, 'CHECK cinco ampliaciones alterado fuera de alcance'); END IF;

  -- Registro técnico, no usuarios demo, catálogos ni reglas provisionales.
  EXECUTE IMMEDIATE 'INSERT INTO EVOLUCIONES_NUCLEO(ID,SCRIPT_SHA256) VALUES (:1,:2)'
    USING '001-caso-solicitud-item', script_sha;
  COMMIT;
  DBMS_OUTPUT.PUT_LINE('Incremento estructural registrado. No activar la aplicacion Oracle.');
EXCEPTION
  WHEN OTHERS THEN
    ROLLBACK;
    DBMS_OUTPUT.PUT_LINE('FALLO: DDL previo puede estar confirmado. Restaurar/revisar con DBA; no reintentar automaticamente.');
    RAISE;
END;
/
EXIT SUCCESS
