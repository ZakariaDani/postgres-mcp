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

/** Run one statement; readOnly wraps it in a READ ONLY transaction so the server rejects writes. */
export async function run(sql: string, params: unknown[] = [], readOnly = false): Promise<pg.QueryResult> {
  const client = await pool.connect();
  try {
    if (!readOnly) return await client.query(sql, params);
    await client.query("BEGIN READ ONLY");
    try {
      return await client.query(sql, params);
    } finally {
      await client.query("ROLLBACK");
    }
  } finally {
    client.release();
  }
}
