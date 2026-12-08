import pg from "pg";

const { Pool } = pg;

const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST ?? "localhost",
        port: Number(process.env.PGPORT ?? 5432),
        database: process.env.PGDATABASE,
        user: process.env.PGUSER,
        password: process.env.PGPASSWORD
      }
);
if (process.env.PGSSL === "true") pool.options.ssl = true;

export const ident = (name: string): string => pg.escapeIdentifier(name);
export const qualified = (schema: string, table: string): string => `${ident(schema)}.${ident(table)}`;

/** Run SQL; readOnly wraps a single statement in a READ ONLY transaction so the server rejects writes. */
export async function run(sql: string, params: unknown[] = [], readOnly = false): Promise<pg.QueryResult> {
  const client = await pool.connect();
  try {
    if (!readOnly) return await client.query(sql, params);
    await client.query("BEGIN READ ONLY");
    try {
      // The extended protocol accepts one statement only, so "COMMIT; ..." cannot leave the transaction.
      const singleStatement: pg.QueryConfig & { queryMode: "extended" } = {
        text: sql,
        values: params,
        queryMode: "extended"
      };
      return await client.query(singleStatement);
    } finally {
      await client.query("ROLLBACK");
    }
  } finally {
    client.release();
  }
}
