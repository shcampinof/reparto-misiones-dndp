// Transactional contract double, not an Oracle SQL engine.
export function relationalPool() {
  const pool = {
    rows: [],
    connections: [],
    tail: Promise.resolve(),
    failCommit: false,
  };
  pool.getConnection = async () => {
    let pending = [],
      unlock;
    const connection = {
      events: [],
      async execute(sql, binds = {}) {
        this.events.push(sql);
        if (sql.startsWith("ALTER SESSION")) return {};
        if (sql.startsWith("INSERT INTO CASOS")) {
          if (!unlock) {
            const previous = pool.tail;
            pool.tail = new Promise((r) => {
              unlock = r;
            });
            await previous;
          }
          if (
            [...pool.rows, ...pending].some(
              (r) =>
                r.PUBLIC_KEY === binds.publicKey ||
                (r.AREA_CODE === (binds.areaId === 11 ? "INV" : "VIC") &&
                  r.IDENTIFIER_TYPE === binds.identifierType &&
                  r.IDENTIFIER === binds.identifier),
            )
          )
            throw Object.assign(new Error("duplicate"), { errorNum: 1 });
          pending.push({
            ID: String(pool.rows.length + pending.length + 1),
            PUBLIC_KEY: binds.publicKey,
            AREA_CODE: binds.areaId === 11 ? "INV" : "VIC",
            IDENTIFIER_TYPE: binds.identifierType,
            IDENTIFIER: binds.identifier,
            CREATED_AT: "2026-11-11T00:00:00.000000Z",
          });
          return { rowsAffected: 1 };
        }
        if (sql.startsWith("SELECT AREA_ID"))
          return {
            rows:
              binds.code === "INV"
                ? [{ AREA_ID: 11 }]
                : binds.code === "VIC"
                  ? [{ AREA_ID: 22 }]
                  : [],
          };
        if (sql.includes("FROM CASOS C JOIN AREAS"))
          return {
            rows: [...pool.rows, ...pending]
              .filter((r) =>
                sql.includes("WHERE C.CLAVE_PUBLICA")
                  ? r.PUBLIC_KEY === binds.publicKey
                  : r.AREA_CODE === binds.areaCode &&
                    r.IDENTIFIER_TYPE === binds.identifierType &&
                    r.IDENTIFIER === binds.identifier,
              )
              .map((r) => ({ ...r })),
          };
        throw new Error("Unexpected SQL in contract double");
      },
      async commit() {
        this.events.push("COMMIT");
        if (pool.failCommit) throw new Error("COMMIT_FAILED");
        pool.rows.push(...pending);
        pending = [];
        unlock?.();
        unlock = undefined;
      },
      async rollback() {
        this.events.push("ROLLBACK");
        pending = [];
        unlock?.();
        unlock = undefined;
      },
      async close() {
        this.events.push("CLOSE");
      },
    };
    pool.connections.push(connection);
    return connection;
  };
  return pool;
}
