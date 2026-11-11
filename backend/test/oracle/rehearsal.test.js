import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  prepareRehearsal,
  runRehearsal,
  sqlFile,
} from "../../src/infrastructure/persistence/oracle/evolution/rehearsal.js";
import { verifyTarget } from "../../src/infrastructure/persistence/oracle/evolution/rehearsal.js";
import { rehearsalConfig } from "../../src/infrastructure/persistence/oracle/evolution/rehearsal-config.js";
const bytes = readFileSync(sqlFile);
const config = {
  schema: "SIGIP_COPY",
  hash: createHash("sha256").update(bytes).digest("hex"),
  oracle: { callTimeout: 1000 },
};
function fake(state = "BASELINE", failPre = false) {
  const events = [];
  const connection = {
    async execute(sql) {
      events.push(sql);
      if (sql.startsWith("ALTER SESSION")) return {};
      if (sql.startsWith("DECLARE")) {
        if (sql.includes("RETURN;\nEND;")) {
          if (failPre) throw Object.assign(new Error(), { errorNum: 20038 });
          return {};
        }
        state = "APPLIED";
        return {};
      }
      if (sql.includes("AS ACTOR"))
        return { rows: [{ ACTOR: config.schema, SCHEMA: config.schema }] };
      if (sql.includes("FROM SESSION_PRIVS"))
        return {
          rows: [
            { PRIVILEGE: "CREATE TABLE" },
            { PRIVILEGE: "UNLIMITED TABLESPACE" },
          ],
        };
      if (sql.includes("FROM USER_TS_QUOTAS")) return { rows: [] };
      if (sql.includes("FROM USER_OBJECTS WHERE OBJECT_TYPE"))
        return {
          rows:
            state === "BASELINE"
              ? []
              : state === "APPLIED"
                ? ["CASOS", "ITEMS_SOLICITUD", "EVOLUCIONES_NUCLEO"].map(
                    (OBJECT_NAME) => ({ OBJECT_NAME }),
                  )
                : [{ OBJECT_NAME: "CASOS" }],
        };
      if (sql.includes("FROM USER_TAB_COLUMNS"))
        return {
          rows:
            state === "APPLIED"
              ? ["CASO_ID", "CLAVE_PUBLICA", "REVISION"].map((COLUMN_NAME) => ({
                  COLUMN_NAME,
                }))
              : [],
        };
      if (sql.includes("SELECT SCRIPT_SHA256"))
        return { rows: [{ SCRIPT_SHA256: config.hash }] };
      if (sql.includes("CONSTRAINT_TYPE='R'")) return { rows: [{ N: 3 }] };
      if (sql.includes("COUNT(*)")) return { rows: [{ N: 0 }] };
      throw new Error("Unexpected SQL");
    },
    async rollback() {
      events.push("ROLLBACK");
    },
    async close() {
      events.push("CLOSE");
    },
  };
  return { events, getConnection: async () => connection };
}
test("ejecutor: hash exacto, binds y bloque PL/SQL íntegro; preflight antes del DDL", async () => {
  const p = prepareRehearsal(bytes, config);
  assert.ok(!p.block.includes("SET SERVEROUTPUT"));
  assert.ok(!p.block.includes("&1"));
  assert.equal(p.binds.arg1, "SIGIP_COPY");
  assert.ok(!p.pre.includes("ddl(q'~CREATE"));
  assert.ok(p.pre.includes("verify_original_metadata(TRUE)"));
  assert.ok(p.block.includes("verify_original_metadata(FALSE)"));
  const pool = fake();
  assert.equal(
    (await runRehearsal(pool, config, "preflight", p)).state,
    "PREFLIGHT_OK",
  );
  assert.equal(pool.events.filter((s) => s.startsWith("DECLARE")).length, 1);
  assert.equal(pool.events.at(-1), "CLOSE");
});
test("ejecutor: hash cambiado, SQLPlus no soportado y estado parcial no se reintentan", async () => {
  assert.throws(
    () => prepareRehearsal(Buffer.concat([bytes, Buffer.from(" ")]), config),
    { code: "REHEARSAL_HASH_MISMATCH" },
  );
  const changed = Buffer.from(
    bytes.toString().replace("SET ECHO OFF", "SPOOL file"),
  );
  assert.throws(
    () =>
      prepareRehearsal(changed, {
        ...config,
        hash: createHash("sha256").update(changed).digest("hex"),
      }),
    { code: "REHEARSAL_SQLPLUS_UNSUPPORTED" },
  );
  const pool = fake("PARTIAL");
  await assert.rejects(
    runRehearsal(pool, config, "apply", prepareRehearsal(bytes, config)),
    { code: "REHEARSAL_PARTIAL" },
  );
  assert.ok(!pool.events.some((s) => s.startsWith("DECLARE")));
});
test("ejecutor: precondición rechazada no envía bloque de DDL", async () => {
  const pool = fake("BASELINE", true);
  await assert.rejects(
    runRehearsal(pool, config, "apply", prepareRehearsal(bytes, config)),
  );
  assert.equal(pool.events.filter((s) => s.startsWith("DECLARE")).length, 1);
  assert.equal(pool.events.at(-1), "CLOSE");
});
test("configuración: sin archivo separado, fuente institucional o confirmaciones no puede conectar", () => {
  assert.throws(() => rehearsalConfig(), {
    code: "REHEARSAL_SEPARATE_CONFIG_REQUIRED",
  });
  assert.throws(() => rehearsalConfig("/tmp/.env.oracle"));
  const dir = mkdtempSync(path.join(tmpdir(), "sigip-config-"));
  try {
    const file = path.join(dir, "copy.env");
    writeFileSync(
      file,
      "ORACLE_USER=USRADMINBD\nORACLE_REHEARSAL_SCHEMA=USRADMINBD",
    );
    assert.throws(() => rehearsalConfig(file), {
      code: "REHEARSAL_SCHEMA_INVALID",
    });
    writeFileSync(
      file,
      "ORACLE_USER=SIGIP_COPY\nORACLE_REHEARSAL_SCHEMA=SIGIP_COPY\nORACLE_ALLOW_EXISTING_SCHEMA=false\nORACLE_SEED_DEMO=false\nENABLE_DEMO_ACCOUNTS=false\nORACLE_REHEARSAL_SQL_SHA256=" +
        config.hash,
    );
    assert.throws(() => rehearsalConfig(file), {
      code: "REHEARSAL_EVIDENCE_REQUIRED",
    });
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("ejecutor: aplicar separa precheck, bloque original y postcheck; no reaplica", async () => {
  const pool = fake();
  const p = prepareRehearsal(bytes, config);
  assert.equal((await runRehearsal(pool, config, "apply", p)).state, "APPLIED");
  assert.equal(pool.events.filter((s) => s.startsWith("DECLARE")).length, 2);
  await assert.rejects(runRehearsal(pool, config, "apply", p), {
    code: "REHEARSAL_ALREADY_APPLIED",
  });
  assert.equal(pool.events.filter((s) => s.startsWith("DECLARE")).length, 2);
  assert.equal(
    (await runRehearsal(pool, config, "postcheck", p)).state,
    "APPLIED",
  );
});

test("configuración: evidencia real legible/hash y sin herencia del entorno del servicio", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sigip-proof-"));
  try {
    const file = path.join(dir, "copy.env"),
      proof = path.join(dir, "approved.txt");
    writeFileSync(proof, "Synthetic test evidence, not a DBA authorization");
    const env = {
      ORACLE_USER: "SIGIP_COPY",
      ORACLE_PASSWORD: "test-only",
      ORACLE_CONNECT_STRING: "example.invalid/test",
      ORACLE_REHEARSAL_SCHEMA: "SIGIP_COPY",
      ORACLE_REHEARSAL_AUTHORIZATION: proof,
      ORACLE_REHEARSAL_BACKUP_EVIDENCE: proof,
      ORACLE_REHEARSAL_RESTORE_EVIDENCE: proof,
      ORACLE_REHEARSAL_ISOLATED: "true",
      ORACLE_REHEARSAL_WRITERS_STOPPED: "true",
      ORACLE_ALLOW_EXISTING_SCHEMA: "false",
      ORACLE_SEED_DEMO: "false",
      ENABLE_DEMO_ACCOUNTS: "false",
      ORACLE_REHEARSAL_SQL_SHA256: config.hash,
    };
    writeFileSync(
      file,
      Object.entries(env)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n"),
      { mode: 0o600 },
    );
    const c = rehearsalConfig(file);
    assert.equal(c.oracle.user, "SIGIP_COPY");
    assert.equal(
      c.evidence.backup.sha256,
      createHash("sha256").update(readFileSync(proof)).digest("hex"),
    );
    rmSync(proof);
    assert.throws(() => rehearsalConfig(file), {
      code: "REHEARSAL_EVIDENCE_FILE_REQUIRED",
    });
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("desarrollo: autorización y respaldo diferido explícitos; USRADMINBD sigue prohibido en copia", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sigip-dev-"));
  try {
    const file = path.join(dir, "dev.env");
    const env = {
      ORACLE_REHEARSAL_MODE: "development",
      ORACLE_USER: "USRADMINBD",
      ORACLE_PASSWORD: "test-only",
      ORACLE_CONNECT_STRING: "example.invalid/dev",
      ORACLE_REHEARSAL_SCHEMA: "USRADMINBD",
      ORACLE_REHEARSAL_SQL_SHA256: config.hash,
      ORACLE_ALLOW_EXISTING_SCHEMA: "false",
      ORACLE_SEED_DEMO: "false",
      ENABLE_DEMO_ACCOUNTS: "false",
      ORACLE_DEVELOPMENT_AUTHORIZATION: "USER_AUTHORIZED_DEVELOPMENT_001",
      ORACLE_DEVELOPMENT_BACKUP_POLICY: "deferred-by-user",
      ORACLE_DEVELOPMENT_ACTIVITY_CHECKED: "true",
    };
    const save = () =>
      writeFileSync(
        file,
        Object.entries(env)
          .map(([k, v]) => `${k}=${v}`)
          .join("\n"),
      );
    save();
    const cfg = rehearsalConfig(file);
    assert.equal(cfg.mode, "development");
    assert.equal(cfg.evidence.decision.backupPolicy, "deferred-by-user");
    const p = prepareRehearsal(bytes, cfg);
    assert.equal(p.binds.arg2, "DESARROLLO_AUTORIZADO_USUARIO");
    assert.equal(p.binds.arg3, "RESPALDO_DIFERIDO_USUARIO");
    assert.equal(p.binds.arg4, "SIN_ACTIVIDAD_TRANSACCIONAL_OBSERVADA");
    env.ORACLE_DEVELOPMENT_BACKUP_POLICY = "";
    save();
    assert.throws(() => rehearsalConfig(file), {
      code: "DEVELOPMENT_AUTHORIZATION_REQUIRED",
    });
    env.ORACLE_REHEARSAL_MODE = "isolated-copy";
    save();
    assert.throws(() => rehearsalConfig(file), {
      code: "REHEARSAL_SCHEMA_INVALID",
    });
    env.ORACLE_REHEARSAL_MODE = "development";
    env.ORACLE_USER = env.ORACLE_REHEARSAL_SCHEMA = "SYSTEM";
    save();
    assert.throws(() => rehearsalConfig(file), {
      code: "REHEARSAL_SCHEMA_INVALID",
    });
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("destino: referencias internas legítimas y CREATE ANY TABLE efectivo, sin aceptar origen desde otra copia", async () => {
  const c = {
    async execute(sql) {
      if (sql.includes("AS ACTOR"))
        return { rows: [{ ACTOR: "USRADMINBD", SCHEMA: "USRADMINBD" }] };
      if (sql.includes("SESSION_PRIVS"))
        return { rows: [{ PRIVILEGE: "CREATE ANY TABLE" }] };
      if (sql.includes("USER_TS_QUOTAS"))
        return { rows: [{ MAX_BYTES: -1, BYTES: 100 }] };
      return { rows: [{ N: 3 }] };
    },
  };
  await verifyTarget(c, "USRADMINBD", "development");
  await assert.rejects(verifyTarget(c, "USRADMINBD", "isolated-copy"), {
    code: "REHEARSAL_IDENTITY_MISMATCH",
  });
  await assert.rejects(verifyTarget(c, "UNEXPECTED", "development"), {
    code: "REHEARSAL_IDENTITY_MISMATCH",
  });
  const other = {
    async execute(sql) {
      if (sql.includes("AS ACTOR"))
        return { rows: [{ ACTOR: "SIGIP_COPY", SCHEMA: "SIGIP_COPY" }] };
      return c.execute(sql);
    },
  };
  await assert.rejects(verifyTarget(other, "SIGIP_COPY", "isolated-copy"), {
    code: "REHEARSAL_SOURCE_DEPENDENCY",
  });
});
