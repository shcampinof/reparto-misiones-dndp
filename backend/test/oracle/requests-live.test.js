import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomInt } from "node:crypto";
import {
  createOraclePool,
  withOracleConnection,
  queryOptions,
} from "../../src/infrastructure/persistence/oracle/connection.js";
import { rehearsalConfig } from "../../src/infrastructure/persistence/oracle/evolution/rehearsal-config.js";
import {
  loadRehearsal,
  verifyTarget,
  postcheck,
} from "../../src/infrastructure/persistence/oracle/evolution/rehearsal.js";
import { oracleUnitOfWork } from "../../src/infrastructure/persistence/oracle/relational/cases.js";
import {
  writeSubmission,
  RelationalRequests,
} from "../../src/infrastructure/persistence/oracle/relational/requests.js";
const key = () => `SIGIP_TEST_${randomUUID()}`;
const legal = () => ({
  identifierType: "SPOA",
  identifier: "0" + Array.from({ length: 20 }, () => randomInt(10)).join(""),
});

test(
  "Oracle REAL 002: unidad CASO SOLICITUD ITEMS",
  {
    skip:
      process.env.SIGIP_ORACLE_REQUESTS_LIVE !== "true"
        ? "Requiere 002 aplicado y autorización técnica explícita"
        : false,
  },
  async (t) => {
    const cfg = rehearsalConfig(process.env.SIGIP_ORACLE_REHEARSAL_ENV);
    const prepared = await loadRehearsal(cfg, "002");
    const pool = await createOraclePool(cfg.oracle);
    const work = (fn) =>
      oracleUnitOfWork(pool, cfg.oracle, (cases) =>
        fn(new RelationalRequests(cases.connection), cases),
      );
    const write = (input) =>
      writeSubmission(pool, cfg.oracle, input, { keyFactory: key });
    const base = () => ({
      areaCode: "INV",
      actor: "SIGIP_TEST_ACTOR",
      submissionKey: key(),
      case: legal(),
      requesterKey: "SIGIP_TEST_DEF_INV",
      items: [
        { number: 1, serviceCode: "SIGIP_TEST_SVC_A", serviceVersion: 1 },
        { number: 2, serviceCode: "SIGIP_TEST_SVC_B", serviceVersion: 1 },
      ],
    });
    const counts = () =>
      withOracleConnection(
        pool,
        cfg.oracle,
        async (c) =>
          (
            await c.execute(
              "SELECT (SELECT COUNT(*) FROM CASOS) AS CASOS,(SELECT COUNT(*) FROM SOLICITUDES) AS SOL,(SELECT COUNT(*) FROM ITEMS_SOLICITUD) AS ITEMS,(SELECT COUNT(*) FROM ENVIOS_SOL) AS ENVIOS,(SELECT COUNT(*) FROM REGISTRO_PERSISTENCIA) AS TRAZAS,(SELECT NVL(SUM(ULTIMO),0) FROM CONSECUTIVOS_SOL) AS CONTADOR FROM DUAL",
              {},
              queryOptions,
            )
          ).rows[0],
      );
    try {
      await withOracleConnection(pool, cfg.oracle, async (c) => {
        await verifyTarget(c, cfg.schema, cfg.mode);
        await postcheck(c, prepared.hash, "002");
        await c.execute(
          "INSERT INTO REGIONALES (NOMBRE,ACTIVO) SELECT 'SIGIP_TEST_REGION','S' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM REGIONALES WHERE NOMBRE='SIGIP_TEST_REGION')",
          {},
          queryOptions,
        );
        const region = (
          await c.execute(
            "SELECT REGIONAL_ID FROM REGIONALES WHERE NOMBRE='SIGIP_TEST_REGION'",
            {},
            queryOptions,
          )
        ).rows[0].REGIONAL_ID;
        for (const code of ["INV", "VIC"]) {
          const area = (
            await c.execute(
              "SELECT AREA_ID FROM AREAS WHERE CODIGO=:code AND ACTIVO='S'",
              { code },
              queryOptions,
            )
          ).rows[0];
          assert.ok(area, "Catálogo de área esperado");
          const areaId = area.AREA_ID,
            publicKey = `SIGIP_TEST_DEF_${code}`;
          await c.execute(
            `INSERT INTO DEFENSORES (AREA_ID,CEDULA,NOMBRE,CORREO,REGIONAL_ID,TIPO,ACTIVO,CLAVE_PUBLICA) SELECT :areaId,:cedula,:name,:email,:region,:type,'S',:publicKey FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM DEFENSORES WHERE CLAVE_PUBLICA=:publicKey)`,
            {
              areaId,
              cedula: `SIGIP_TEST_${code}`,
              name: publicKey,
              email: `sigip-test-${code.toLowerCase()}@example.invalid`,
              region,
              type: code === "INV" ? "DEFENSOR_PUBLICO" : "RJV",
              publicKey,
            },
            queryOptions,
          );
          for (const service of ["SIGIP_TEST_SVC_A", "SIGIP_TEST_SVC_B"]) {
            await c.execute(
              "INSERT INTO SERVICIOS (AREA_ID,CODIGO,NOMBRE,ES_TECNICO) SELECT :areaId,:service,:service,'S' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM SERVICIOS WHERE AREA_ID=:areaId AND CODIGO=:service)",
              { areaId, service },
              queryOptions,
            );
            await c.execute(
              "INSERT INTO SERVICIO_VERSIONES (AREA_ID,CODIGO,VERSION,ACTIVO,VIGENTE_DESDE) SELECT :areaId,:service,1,'S',TO_TIMESTAMP_TZ('2000-01-01 00:00:00 UTC','YYYY-MM-DD HH24:MI:SS TZR') FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM SERVICIO_VERSIONES WHERE AREA_ID=:areaId AND CODIGO=:service AND VERSION=1)",
              { areaId, service },
              queryOptions,
            );
          }
        }
        await c.commit();
      });
      let first, input;
      await t.test(
        "dos ítems, caso único, consulta desde otra conexión y ceros",
        async () => {
          input = base();
          first = await write(input);
          assert.equal(first.items.length, 2);
          assert.equal(first.items[0].OPERATIONAL_STATE, null);
          assert.equal(first.items[0].RECORD_PHASE, "CREADO_INTERNO");
          assert.deepEqual(
            await work((r) => r.findByPublicKey("INV", first.PUBLIC_KEY)),
            first,
          );
          const c = await work((r, cases) =>
            cases.findByPublicKey(first.CASE_KEY),
          );
          assert.equal(c.IDENTIFIER, input.case.identifier);
          assert.equal(
            await work((r) => r.findByPublicKey("VIC", first.PUBLIC_KEY)),
            null,
          );
        },
      );
      await t.test(
        "segunda solicitud mismo caso; lectura por caso y área",
        async () => {
          const before = await counts();
          const second = await write({ ...input, submissionKey: key() });
          assert.equal(second.CASE_ID, first.CASE_ID);
          assert.notEqual(second.ID, first.ID);
          assert.equal((await counts()).CASOS, before.CASOS);
          assert.equal(
            (await work((r) => r.findByCase("INV", first.CASE_KEY))).length,
            2,
          );
          assert.deepEqual(
            await work((r) => r.findByCase("VIC", first.CASE_KEY)),
            [],
          );
        },
      );
      await t.test(
        "reintento y conflicto de contenido no duplican ni dejan reservas",
        async () => {
          const before = await counts();
          assert.deepEqual(await write(input), first);
          await assert.rejects(
            write({ ...input, items: input.items.slice(0, 1) }),
            { code: "REQUEST_IDEMPOTENCY_CONFLICT" },
          );
          assert.deepEqual(await counts(), before);
          assert.equal(pool.connectionsInUse, 0);
        },
      );
      await t.test(
        "dos envíos concurrentes iguales: una solicitud",
        async () => {
          const same = base(),
            before = await counts();
          const [a, b] = await Promise.all([write(same), write(same)]);
          assert.deepEqual(a, b);
          assert.equal((await counts()).SOL, before.SOL + 1);
        },
      );
      await t.test(
        "envíos distintos concurrentes mismo caso, consecutivos sin colisión",
        async () => {
          const before = await counts();
          const results = await Promise.all(
            Array.from({ length: 4 }, () =>
              write({ ...input, submissionKey: key() }),
            ),
          );
          assert.equal(new Set(results.map((r) => r.CONSECUTIVO)).size, 4);
          assert.ok(results.every((r) => r.CASE_ID === first.CASE_ID));
          assert.equal((await counts()).CASOS, before.CASOS);
        },
      );
      await t.test(
        "fallo de segundo ítem revierte caso nuevo, solicitud, primer ítem, contador, reserva y traza",
        async () => {
          const failed = base(),
            before = await counts();
          failed.items[1].serviceVersion = 999;
          await assert.rejects(write(failed), {
            code: "REQUEST_SERVICE_VERSION_INVALID",
          });
          assert.deepEqual(await counts(), before);
          assert.equal(
            await work((r, cases) =>
              cases.findByIdentity({ areaCode: "INV", ...failed.case }),
            ),
            null,
          );
          assert.equal(pool.connectionsInUse, 0);
          const recovered = await write({ ...failed, items: input.items });
          assert.ok(recovered.ID);
        },
      );
      await t.test(
        "fallo conserva caso existente; rechaza referencias entre áreas y versión inválida",
        async () => {
          const before = await counts();
          const invalid = {
            ...input,
            submissionKey: key(),
            items: [
              input.items[0],
              { ...input.items[1], serviceCode: "SIGIP_TEST_MISSING" },
            ],
          };
          await assert.rejects(write(invalid), {
            code: "REQUEST_SERVICE_VERSION_INVALID",
          });
          await assert.rejects(
            write({
              ...input,
              submissionKey: key(),
              requesterKey: "SIGIP_TEST_DEF_VIC",
            }),
            { code: "REQUEST_REQUESTER_INVALID" },
          );
          await assert.rejects(
            write({ ...input, submissionKey: key(), status: "ASIGNADA" }),
            { code: "REQUEST_FIELDS_INVALID" },
          );
          assert.deepEqual(await counts(), before);
          assert.ok(
            await work((r, cases) => cases.findByPublicKey(first.CASE_KEY)),
          );
          assert.equal(pool.connectionsInUse, 0);
        },
      );
      await t.test(
        "otra área puede crear mismo identificador; FK rechaza servicio de otra área",
        async () => {
          const vic = await write({
            ...input,
            areaCode: "VIC",
            requesterKey: "SIGIP_TEST_DEF_VIC",
            submissionKey: key(),
          });
          assert.notEqual(vic.CASE_ID, first.CASE_ID);
          await withOracleConnection(pool, cfg.oracle, async (c) => {
            const foreignKey = `SIGIP_TEST_ONLY_INV_${randomInt(1000000)}`;
            const area = (
              await c.execute(
                "SELECT AREA_ID FROM AREAS WHERE CODIGO='INV'",
                {},
                queryOptions,
              )
            ).rows[0].AREA_ID;
            await c.execute(
              "INSERT INTO SERVICIOS (AREA_ID,CODIGO,NOMBRE,ES_TECNICO) VALUES (:area,:code,:code,'S')",
              { area, code: foreignKey },
              queryOptions,
            );
            await c.execute(
              "INSERT INTO SERVICIO_VERSIONES (AREA_ID,CODIGO,VERSION,ACTIVO,VIGENTE_DESDE) VALUES (:area,:code,1,'S',SYSTIMESTAMP)",
              { area, code: foreignKey },
              queryOptions,
            );
            await c.commit();
            await assert.rejects(
              write({
                ...input,
                areaCode: "VIC",
                requesterKey: "SIGIP_TEST_DEF_VIC",
                submissionKey: key(),
                items: [
                  { number: 1, serviceCode: foreignKey, serviceVersion: 1 },
                ],
              }),
              { code: "REQUEST_SERVICE_VERSION_INVALID" },
            );
          });
        },
      );
      assert.equal(pool.connectionsInUse, 0);
    } finally {
      await pool.close(0);
    }
  },
);
