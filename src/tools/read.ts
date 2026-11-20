import { run } from "@/db.js";
import { safe } from "@/tools/result.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp";
import { z } from "zod";

const schema = z.string().default("public").describe("Schema name");

export function registerReadTools(server: McpServer) {
  server.registerTool(
    "list-schemas",
    { description: "List non-system schemas of the database.", inputSchema: {} },
    safe(async () =>
      (
        await run(
          `SELECT schema_name FROM information_schema.schemata
           WHERE schema_name NOT LIKE 'pg\\_%' AND schema_name <> 'information_schema' ORDER BY 1`,
          [],
          true
        )
      ).rows
    )
  );

  server.registerTool(
    "list-tables",
    { description: "List tables and views of a schema.", inputSchema: { schema } },
    safe(async ({ schema }: { schema: string }) =>
      (
        await run(
          `SELECT table_name, table_type FROM information_schema.tables WHERE table_schema = $1 ORDER BY 1`,
          [schema],
          true
        )
      ).rows
    )
  );

  server.registerTool(
    "describe-table",
    {
      description: "Describe a table: columns, types, nullability, defaults, and primary key.",
      inputSchema: { schema, table: z.string().describe("Table name") }
    },
    safe(async ({ schema, table }: { schema: string; table: string }) => {
      const columns = await run(
        `SELECT column_name, data_type, is_nullable, column_default
         FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position`,
        [schema, table],
        true
      );
      const pk = await run(
        `SELECT kcu.column_name FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu USING (constraint_schema, constraint_name)
         WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = $1 AND tc.table_name = $2
         ORDER BY kcu.ordinal_position`,
        [schema, table],
        true
      );
      return { columns: columns.rows, primaryKey: pk.rows.map(r => r.column_name) };
    })
  );

  server.registerTool(
    "query",
    {
      description:
        "Run a read-only SQL query (SELECT, WITH, EXPLAIN...). Runs in a READ ONLY transaction, so writes are rejected by Postgres. Rows are capped by `limit`.",
      inputSchema: {
        sql: z.string().describe("SQL to run"),
        params: z.array(z.unknown()).default([]).describe("Positional parameters for $1, $2, ..."),
        limit: z.number().int().min(1).max(5000).default(200).describe("Max rows returned")
      }
    },
    safe(async ({ sql, params, limit }: { sql: string; params: unknown[]; limit: number }) => {
      const result = await run(sql, params, true);
      return { rowCount: result.rows.length, truncated: result.rows.length > limit, rows: result.rows.slice(0, limit) };
    })
  );
}
